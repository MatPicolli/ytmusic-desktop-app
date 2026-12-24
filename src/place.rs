//! Where the window goes: into a corner of a monitor, how far it has to be dragged to go to another one, and how it
//! gets there. Only numbers, all in physical pixels.

/// The part of a monitor that the taskbar leaves free. `number` is the one in Windows' name for it, "\\.\DISPLAY2".
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Screen {
    pub number: u32,
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
    pub scale: f64,
}

/// shortcut: Windows may count monitors anew after a change of the dock or the driver, and the user then has to choose again.
/// Reads the number at the end of a name like "\\.\DISPLAY2", or 0.
pub fn number(name: &str) -> u32 {
    name.trim_start_matches(|letter: char| !letter.is_ascii_digit()).parse().unwrap_or(0)
}

/// Which corner, as two bits that the page keeps: 0 is the bottom right one.
pub type Corner = u8;
pub const LEFT: Corner = 1;
pub const TOP: Corner = 2;

/// Distance from the edges of the screen, in logical pixels.
const MARGIN: f64 = 12.0;
/// The lowest that the panel still has room for everything, in logical pixels.
const LOWEST: f64 = 600.0;

impl Screen {
    fn margin(&self) -> i32 {
        (MARGIN * self.scale) as i32
    }

    /// The zoom that the user wants, or less if a window of this logical height has no room for it on this screen.
    pub fn zoom(&self, wanted: f64, height: f64) -> f64 {
        wanted.min((self.height - 2 * self.margin()) as f64 / (LOWEST.min(height) * self.scale)).max(0.5)
    }

    /// Width and height of a window with this logical size.
    pub fn fit(&self, (width, height): (f64, f64), zoom: f64) -> (i32, i32) {
        let scale = self.scale * self.zoom(zoom, height);
        ((width * scale).round() as i32, ((height * scale).round() as i32).min(self.height - 2 * self.margin()))
    }

    /// The place of a window of this size in a corner.
    pub fn spot(&self, corner: Corner, (width, height): (i32, i32)) -> (i32, i32) {
        let margin = self.margin();
        let x = if corner & LEFT > 0 { self.x + margin } else { self.x + self.width - width - margin };
        let y = if corner & TOP > 0 { self.y + margin } else { self.y + self.height - height - margin };
        (x, y)
    }

    /// The place closest to this one with all of a window of this size on the screen.
    pub fn keep(&self, (x, y): (i32, i32), (width, height): (i32, i32)) -> (i32, i32) {
        (x.min(self.x + self.width - width).max(self.x), y.min(self.y + self.height - height).max(self.y))
    }

    /// The corner for a window that was in `corner` and is let go at `place`. A third of the way is enough to change it.
    pub fn dropped(&self, corner: Corner, size: (i32, i32), place: (i32, i32)) -> Corner {
        let (home, other) = (self.spot(corner, size), self.spot(corner ^ (LEFT | TOP), size));
        let passed = |home: i32, other: i32, now: i32| {
            // Not just a few pixels, where the panel is almost as high as the screen.
            let enough = ((other - home).abs() as f64 / 3.0).max(60.0 * self.scale);
            // From the left or the top one the way leads to bigger numbers, whether or not there is any to go.
            f64::from(if other > home { now - home } else { home - now }) > enough
        };
        corner ^ if passed(home.0, other.0, place.0) { LEFT } else { 0 } ^ if passed(home.1, other.1, place.1) { TOP } else { 0 }
    }

    /// The corner that is closest to this point.
    pub fn closest(&self, x: i32, y: i32) -> Corner {
        (if x < self.x + self.width / 2 { LEFT } else { 0 }) | if y < self.y + self.height / 2 { TOP } else { 0 }
    }
}

/// How far a window still is from its corner after this many seconds, if it was `distance` away: it swings past it by
/// about `past` and comes back, like on a rubber band. None once it is there.
pub fn swing(distance: f64, past: f64, seconds: f64) -> Option<f64> {
    const TURN: f64 = 0.24; // until it is the farthest past the corner
    if distance < 1.0 {
        return None;
    }
    let slowing = (1.0 / (past / distance).clamp(0.001, 0.15)).ln() / TURN;
    let left = distance * (-slowing * seconds).exp();
    let turning = std::f64::consts::PI / TURN;
    (left >= 0.5).then(|| left * ((turning * seconds).cos() + slowing / turning * (turning * seconds).sin()))
}

#[cfg(test)]
mod tests {
    use super::*;

    const MAIN: Screen = Screen { number: 1, x: 0, y: 0, width: 1920, height: 1032, scale: 1.0 };
    const LEFT_ONE: Screen = Screen { number: 2, x: -2560, y: -200, width: 2560, height: 1400, scale: 1.5 };
    const PANEL: (f64, f64) = (364.0, 740.0);
    const COMPACT: (f64, f64) = (364.0, 180.0);

    #[test]
    fn reads_the_number_of_a_monitor() {
        assert_eq!([r"\\.\DISPLAY1", r"\\.\DISPLAY12", "", "screen"].map(number), [1, 12, 0, 0]);
    }

    #[test]
    fn finds_the_corners() {
        let size = MAIN.fit(PANEL, 1.0);
        assert_eq!(size, (364, 740));
        assert_eq!([0, 1, 2, 3].map(|corner| MAIN.spot(corner, size)), [(1544, 280), (12, 280), (1544, 12), (12, 12)]);
        let size = LEFT_ONE.fit(COMPACT, 1.0);
        assert_eq!(size, (546, 270));
        assert_eq!([0, 3].map(|corner| LEFT_ONE.spot(corner, size)), [(-564, 912), (-2542, -182)]);
    }

    #[test]
    fn stays_on_the_screen_when_it_is_bigger() {
        assert_eq!(MAIN.fit(COMPACT, 1.5), (546, 270));
        let (width, height) = MAIN.fit(PANEL, 2.0); // as big as there is room for
        assert_eq!((width, height), (612, 1008));
        assert_eq!(Screen { height: 1008, scale: 1.5, ..MAIN }.fit(COMPACT, 2.0), (1092, 540)); // the low one has more room
        let low = Screen { height: 500, ..MAIN };
        assert!(low.fit(PANEL, 1.0).1 <= 500 - 24);
    }

    #[test]
    fn changes_the_corner_after_a_third_of_the_way() {
        let size = MAIN.fit(COMPACT, 1.0);
        for corner in 0..4 {
            let (x, y) = MAIN.spot(corner, size);
            let (to_x, to_y) = MAIN.spot(corner ^ 3, size);
            let at = |across: f64, down: f64| {
                let place = (x + (f64::from(to_x - x) * across) as i32, y + (f64::from(to_y - y) * down) as i32);
                MAIN.dropped(corner, size, place)
            };
            assert_eq!(at(0.0, 0.0), corner);
            assert_eq!(at(0.3, 0.3), corner); // back it goes
            assert_eq!(at(-0.5, -0.5), corner); // the other way, off the screen
            assert_eq!(at(0.4, 0.0), corner ^ LEFT);
            assert_eq!(at(0.0, 0.4), corner ^ TOP);
            assert_eq!(at(1.0, 1.0), corner ^ 3);
        }
        let size = MAIN.fit(PANEL, 1.0);
        assert_eq!(MAIN.dropped(0, size, (1544 - 700, 280 - 50)), LEFT); // a bit higher on the way to the left
    }

    #[test]
    fn finds_the_closest_corner_of_another_screen() {
        assert_eq!([(-100, 1000), (-2500, 1000), (-100, 0), (-2500, 0)].map(|(x, y)| LEFT_ONE.closest(x, y)), [0, 1, 2, 3]);
    }

    #[test]
    fn keeps_a_bigger_window_on_the_screen() {
        assert_eq!(MAIN.keep((1500, 250), (546, 1008)), (1374, 24));
        assert_eq!(MAIN.keep((100, 20), (546, 1008)), (100, 20));
        assert_eq!(LEFT_ONE.keep((-3000, -900), (546, 270)), (-2560, -200));
    }

    #[test]
    fn swings_past_the_corner_and_stops() {
        for distance in [2.0, 30.0, 400.0, 1900.0] {
            let way: Vec<_> = (0..200).map_while(|i| swing(distance, 10.0, f64::from(i) / 100.0)).collect();
            let past = way.iter().fold(0.0, |past: f64, left| past.max(-left));
            assert!((way[0] - distance).abs() < 0.01 && way.len() > 10 && way.len() < 100, "{distance}: {}", way.len());
            assert!(past <= 11.0 && (distance < 100.0 || past > 8.0), "{distance}: {past}");
        }
        assert_eq!(swing(0.0, 10.0, 0.0), None);
    }
}
