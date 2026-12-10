//! Home-key decisions are pure and timed; LS2 work stays on the platform worker.
use crate::model::{Inventory, Preferences, valid_app_id};
use serde_json::{Value, json};
use std::{
    collections::HashSet,
    time::{Duration, Instant},
};

pub const APP_ID: &str = "com.ecklf.luma.overlaytest";
pub const DOUBLE_PRESS: Duration = Duration::from_millis(350);

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Action {
    Wait,
    Bar,
    FullHome,
}

#[derive(Default)]
pub struct HomeKey {
    pending: Option<Instant>,
}

impl HomeKey {
    pub fn press(&mut self, now: Instant, locked: bool) -> Action {
        if locked {
            self.cancel();
            return Action::FullHome;
        }
        if self
            .pending
            .is_some_and(|first| now.saturating_duration_since(first) <= DOUBLE_PRESS)
        {
            self.cancel();
            return Action::FullHome;
        }
        self.pending = Some(now);
        Action::Wait
    }

    pub fn poll(&mut self, now: Instant, locked: bool) -> Action {
        if locked {
            self.cancel();
            return Action::Wait;
        }
        if self
            .pending
            .is_some_and(|first| now.saturating_duration_since(first) >= DOUBLE_PRESS)
        {
            self.cancel();
            return Action::Bar;
        }
        Action::Wait
    }

    pub fn cancel(&mut self) {
        self.pending = None;
    }
    pub fn pending(&self) -> bool {
        self.pending.is_some()
    }
}

fn full_home_flag(value: &Value) -> bool {
    if let Some(text) = value.as_str() {
        return serde_json::from_str::<Value>(text)
            .is_ok_and(|value| full_home_flag_object(&value));
    }
    full_home_flag_object(value)
}

fn full_home_flag_object(value: &Value) -> bool {
    value.get("lumaFullHome").and_then(Value::as_bool) == Some(true)
}

/// Service launches (including parental lock enforcement) always open full Home.
/// Only SAM's physical hotKey event enters the single/double press timer.
pub fn is_home_key(message: &Value) -> bool {
    message.get("event").and_then(Value::as_str) == Some("relaunch")
        && message.get("reason").and_then(Value::as_str) == Some("hotKey")
        && !full_home_flag(message)
        && !message.get("parameters").is_some_and(full_home_flag)
        && !message.get("params").is_some_and(full_home_flag)
}

/// Export only app identities and UI labels. HA credentials never leave Preferences.
pub fn payload(preferences: &Preferences, inventory: &Inventory) -> Value {
    let mut seen = HashSet::new();
    let apps: Vec<_> = preferences
        .favorites(&inventory.apps)
        .into_iter()
        .filter(|id| {
            valid_app_id(id)
                && id != APP_ID
                && !preferences.hidden.contains(id)
                && seen.insert(id.clone())
        })
        .filter_map(|id| {
            inventory
                .apps
                .iter()
                .find(|app| app.id == id)
                .map(|app| json!({"id": app.id, "title": app.title}))
        })
        .collect();
    let language = preferences.language;
    json!({
        "version": 1,
        "language": language.code(),
        "apps": apps,
        "labels": {
            "hint": language.t("appBarHint"),
            "home": language.t("appBarFullHome"),
            "close": language.t("appBarClose"),
            "empty": language.t("appBarEmpty"),
            "opening": language.t("opening"),
            "error": language.t("appOpenError"),
            "timeout": language.t("appBarTimeout")
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::App;

    #[test]
    fn dismissed_bar_requests_and_their_replies_become_stale() {
        let platform = crate::platform::Platform::new(false, false);
        platform.open_app_bar(json!({"version":1,"apps":[]}));
        platform.dismiss_app_bar();
        assert!(!platform.current_app_bar(1));
        platform.open_app_bar(json!({"version":1,"apps":[]}));
        loop {
            let response = platform
                .receiver
                .recv_timeout(Duration::from_secs(2))
                .unwrap();
            if let crate::platform::Response::AppBarOpened { generation, result } = response {
                if platform.current_app_bar(generation) {
                    assert_eq!(generation, 3);
                    assert!(result.is_ok());
                    break;
                }
            }
        }
    }

    #[test]
    fn single_press_waits_and_double_press_never_launches_the_bar() {
        let start = Instant::now();
        let mut key = HomeKey::default();
        assert_eq!(key.press(start, false), Action::Wait);
        assert_eq!(
            key.poll(start + Duration::from_millis(349), false),
            Action::Wait
        );
        assert_eq!(
            key.press(start + Duration::from_millis(350), false),
            Action::FullHome
        );
        assert_eq!(
            key.poll(start + Duration::from_secs(2), false),
            Action::Wait
        );
        key.press(start, false);
        assert_eq!(key.poll(start + DOUBLE_PRESS, false), Action::Bar);
        assert!(!key.pending());
    }

    #[test]
    fn lock_or_explicit_home_cancels_pending_bar() {
        let start = Instant::now();
        let mut key = HomeKey::default();
        key.press(start, false);
        key.poll(start, true);
        assert_eq!(key.poll(start + DOUBLE_PRESS, false), Action::Wait);
        assert_eq!(key.press(start, true), Action::FullHome);
        key.press(start, false);
        key.cancel();
        assert_eq!(key.poll(start + DOUBLE_PRESS, false), Action::Wait);
    }

    #[test]
    fn only_a_physical_home_key_uses_the_timer() {
        let base = json!({"event":"relaunch", "reason":"hotKey"});
        assert!(is_home_key(&base));
        for parameters in [
            json!({"lumaFullHome":true}),
            json!("{\"lumaFullHome\":true}"),
        ] {
            let mut message = base.clone();
            message["parameters"] = parameters;
            assert!(!is_home_key(&message));
        }
        assert!(!is_home_key(&json!({"event":"relaunch","reason":"launch"})));
        assert!(!is_home_key(&json!({"event":"registered"})));
    }

    #[test]
    fn bar_matches_pinned_apps_order_without_hidden_missing_or_duplicate_apps() {
        let mut preferences = Preferences::default();
        preferences.favorites = Some(vec![
            "youtube.leanback.v4".into(),
            "netflix".into(),
            "missing.app".into(),
            "youtube.leanback.v4".into(),
            APP_ID.into(),
        ]);
        preferences.hidden = vec!["netflix".into()];
        preferences.ha_token = "private-device-token".into();
        let inventory = Inventory {
            apps: vec![
                App::new("netflix", "Netflix"),
                App::new("youtube.leanback.v4", "YouTube"),
                App::new(APP_ID, "Bar"),
            ],
            inputs: vec![],
        };
        let value = payload(&preferences, &inventory);
        assert_eq!(
            value["apps"],
            json!([{"id":"youtube.leanback.v4","title":"YouTube"}])
        );
        assert!(!value.to_string().contains("private-device-token"));
        preferences.favorites = Some(vec![]);
        assert_eq!(payload(&preferences, &inventory)["apps"], json!([]));
    }
}
