//! The season crosses New Year; use the TV's local calendar date supplied by main.
use serde::{Deserialize, Serialize};
use time::{Date, Month};

#[derive(Clone, Copy, Debug, Default, Deserialize, Serialize, PartialEq)]
pub enum Mode {
    #[default]
    Auto,
    On,
    Off,
}

impl Mode {
    pub fn active(self, date: Date) -> bool {
        match self {
            Self::On => true,
            Self::Off => false,
            Self::Auto => match date.month() {
                Month::December | Month::January => true,
                Month::February => date.day() <= 2,
                _ => false,
            },
        }
    }

    pub fn next(self) -> Self {
        match self {
            Self::Auto => Self::On,
            Self::On => Self::Off,
            Self::Off => Self::Auto,
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            Self::Auto => "stateAuto",
            Self::On => "stateOn",
            Self::Off => "stateOff",
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn season_includes_both_endpoints_across_new_year() {
        for (year, month, day, expected) in [
            (2026, Month::November, 30, false),
            (2026, Month::December, 1, true),
            (2026, Month::December, 31, true),
            (2027, Month::January, 1, true),
            (2027, Month::February, 2, true),
            (2027, Month::February, 3, false),
            (2028, Month::February, 29, false),
        ] {
            let date = Date::from_calendar_date(year, month, day).unwrap();
            assert_eq!(Mode::Auto.active(date), expected);
            assert!(Mode::On.active(date));
            assert!(!Mode::Off.active(date));
        }
    }

    #[test]
    fn legacy_preferences_and_manual_override_round_trip() {
        let mut preferences: crate::model::Preferences = serde_json::from_str("{}").unwrap();
        assert_eq!(preferences.christmas, Mode::Auto);
        assert!(!preferences.christmas_wallpaper);
        preferences.christmas = Mode::Off;
        preferences.christmas_wallpaper = true;
        let restored: crate::model::Preferences =
            serde_json::from_value(serde_json::to_value(preferences).unwrap()).unwrap();
        assert_eq!(restored.christmas, Mode::Off);
        assert!(restored.christmas_wallpaper);
        assert_eq!(Mode::Auto.next().next().next(), Mode::Auto);
    }
}
