//! Small batched shapes, no image decoding or full-screen translucent effects per frame.
use super::*;

fn seconds(state: &State) -> f32 {
    if state.preferences.reduced_motion {
        0.
    } else {
        // Wrap after an hour to keep floating point positions precise during long uptime.
        (state.seasonal_since.elapsed().as_secs_f64() % 3600.) as f32
    }
}

pub(super) fn snow(out: &mut Scene, state: &State) {
    let seconds = seconds(state);
    for index in 0..48 {
        let seed = index as f32;
        let radius = 1.5 + (index % 4) as f32 * 0.65;
        let speed = 16. + (index % 7) as f32 * 5.;
        let y = (seed * 137. + seconds * speed) % 1100. - 10.;
        let x = (seed * 359. + (seconds * 0.35 + seed).sin() * 18. + 30.) % 1920.;
        // Do not submit snow hidden behind the opaque PIN panel.
        if state.locked() && x > 450. && x < 1470. && y > 180. && y < 900. {
            continue;
        }
        out.shape(
            Rect::new(x, y, radius * 2., radius * 2.),
            radius,
            c(0xffffff, 0.3 + (index % 3) as f32 * 0.16),
        );
    }
}

pub(super) fn decorations(out: &mut Scene, state: &State) {
    let seconds = seconds(state);
    const COLORS: [u32; 4] = [0xf46565, 0xffd77b, 0x6ad3a0, 0x83baff];
    // A drooping cable and bulbs across the top, clear of the PIN and buttons.
    for index in 0..40 {
        let x = index as f32 * 49.;
        let y = 28. + (x / 1920. * std::f32::consts::PI).sin() * 40.;
        out.shape(Rect::new(x, y, 51., 2.), 1., c(0x35604b, 1.));
        if index % 2 == 0 {
            let alpha = 0.78 + (seconds * 0.65 + index as f32).sin() * 0.12;
            out.shape(Rect::new(x + 18., y, 4., 10.), 1., c(0x596550, 1.));
            out.shape(
                Rect::new(x + 14., y + 8., 12., 18.),
                6.,
                c(COLORS[(index / 2) % 4], alpha),
            );
        }
    }
    for (index, x) in [160., 330., 1590., 1760.].into_iter().enumerate() {
        let length = 105. + (index % 2) as f32 * 65.;
        let sway = (seconds * 0.45 + index as f32).sin() * 4.;
        out.shape(Rect::new(x + sway, 0., 2., length), 1., c(0xdac99b, 0.8));
        out.shape(
            Rect::new(x - 6. + sway, length - 3., 14., 9.),
            2.,
            c(0xdac99b, 1.),
        );
        out.shape(
            Rect::new(x - 23. + sway, length + 4., 48., 48.),
            24.,
            c(COLORS[index], 1.),
        );
        out.shape(
            Rect::new(x - 12. + sway, length + 12., 9., 16.),
            4.,
            c(0xffffff, 0.3),
        );
    }
}
