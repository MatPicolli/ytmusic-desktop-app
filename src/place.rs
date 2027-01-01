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

    /// The zoom that the user wants, or less if a window of this logical size has no room for it on this screen.
    pub fn zoom(&self, wanted: f64, (width, height): (f64, f64)) -> f64 {
        let room = |length: i32, needed: f64| (length - 2 * self.margin()) as f64 / (needed * self.scale);
        wanted.min(room(self.height, LOWEST.min(height))).min(room(self.width, width)).max(0.5)
    }

    /// How much larger everything is when the page covers all of this screen, so that it is read from as far away.
    pub fn whole(&self) -> f64 {
        let part = |length: i32, usual: f64| f64::from(length) / self.scale / usual;
        part(self.height, 900.0).min(part(self.width, 1440.0)).clamp(1.0, 1.6)
    }

    /// Width and height of a window with this logical size.
    pub fn fit(&self, (width, height): (f64, f64), zoom: f64) -> (i32, i32) {
        let scale = self.scale * self.zoom(zoom, (width, height));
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

    /// Place and size of a window of this logical size at zoom 1, while `grip` is pulled to another zoom.
    /// It goes no further off the screen than it already was.
    pub fn resized(&self, grip: Grip, (width, height): (f64, f64), zoom: f64) -> ((i32, i32), (i32, i32)) {
        let size = ((width * self.scale * zoom).round() as i32, (height * self.scale * zoom).round() as i32);
        let place = (grip.place.0 + if grip.fixed & LEFT > 0 { 0 } else { grip.size.0 - size.0 }, grip.place.1 + if grip.fixed & TOP > 0 { 0 } else { grip.size.1 - size.1 });
        let (x, y) = (self.x.min(grip.place.0), self.y.min(grip.place.1));
        let (right, bottom) = ((self.x + self.width).max(grip.place.0 + grip.size.0), (self.y + self.height).max(grip.place.1 + grip.size.1));
        (Screen { x, y, width: right - x, height: bottom - y, ..*self }.keep(place, size), size)
    }

    /// Where the bar, of this size, comes to rest when it is let go at `place`, and the edges that it sticks to then, as in `Grip`:
    /// at the top and the bottom when it is near them, and one that stands also at the sides.
    pub fn dock(&self, (x, y): (i32, i32), (width, height): (i32, i32)) -> ((i32, i32), u8) {
        let (gap, near) = ((6.0 * self.scale) as i32, (48.0 * self.scale) as i32);
        let side = |at: i32, start: i32, length: i32, less, more, sticks: bool| {
            let (first, last) = (start + gap, start + length - gap);
            match () {
                _ if at < first + if sticks { near } else { 0 } => (first, if sticks { less } else { 0 }),
                _ if at > last - if sticks { near } else { 0 } => (last, if sticks { more } else { 0 }),
                _ => (at, 0),
            }
        };
        let (x, across) = side(x, self.x, self.width - width, LEFT_EDGE, RIGHT_EDGE, height > width);
        let (y, down) = side(y, self.y, self.height - height, TOP_EDGE, BOTTOM_EDGE, true);
        ((x, y), across | down)
    }

    /// A place for another window of this size next to one at `place`: on the side that has more room.
    pub fn beside(&self, (x, y): (i32, i32), (width, height): (i32, i32), size: (i32, i32)) -> (i32, i32) {
        let gap = self.margin();
        let is_left = x - self.x >= self.x + self.width - x - width;
        self.keep((if is_left { x - gap - size.0 } else { x + width + gap }, y + (height - size.1) / 2), size)
    }

    /// The corner that is closest to this point.
    pub fn closest(&self, x: i32, y: i32) -> Corner {
        (if x < self.x + self.width / 2 { LEFT } else { 0 }) | if y < self.y + self.height / 2 { TOP } else { 0 }
    }
}

/// The edges by which a window can be pulled, as the page counts them.
const LEFT_EDGE: u8 = 1;
const RIGHT_EDGE: u8 = 2;
const TOP_EDGE: u8 = 4;
const BOTTOM_EDGE: u8 = 8;

/// A window that the user pulls by an edge or a corner, as it was at the start.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Grip {
    edges: u8,
    mouse: (i32, i32),
    place: (i32, i32),
    size: (i32, i32),
    zoom: f64,
    /// The corner that stays where it is.
    fixed: Corner,
}

impl Grip {
    /// `corner` is the one that stays in the direction in which nobody pulls. None if the edges make no sense.
    pub fn new(edges: u8, mouse: (i32, i32), place: (i32, i32), size: (i32, i32), zoom: f64, corner: Corner) -> Option<Self> {
        let side = |less, more, bit| match (edges & less > 0, edges & more > 0) {
            (true, false) => Some(0),
            (false, true) => Some(bit),
            (false, false) => Some(corner & bit),
            _ => None,
        };
        let fixed = side(LEFT_EDGE, RIGHT_EDGE, LEFT)? | side(TOP_EDGE, BOTTOM_EDGE, TOP)?;
        ((1..16).contains(&edges) && size.0 > 0 && size.1 > 0).then_some(Grip { edges, mouse, place, size, zoom, fixed })
    }

    /// The zoom with the mouse here, for a window of this logical size. It keeps its proportions, so a corner follows the
    /// mouse along the window's diagonal. Without the jumps of taking whichever direction has the larger change.
    pub fn zoom(&self, mouse: (i32, i32), screen: &Screen, size: (f64, f64)) -> f64 {
        if mouse == self.mouse {
            return self.zoom;
        }
        let pulled = |less, more, from: i32, to: i32, length: i32| {
            let way = if self.edges & less > 0 { from - to } else { to - from };
            if self.edges & (less | more) > 0 { (f64::from(way), f64::from(length)) } else { (0.0, 0.0) }
        };
        let (across, width) = pulled(LEFT_EDGE, RIGHT_EDGE, self.mouse.0, mouse.0, self.size.0);
        let (down, height) = pulled(TOP_EDGE, BOTTOM_EDGE, self.mouse.1, mouse.1, self.size.1);
        let zoom = snapped(self.zoom * (1.0 + (across * width + down * height) / (width * width + height * height)));
        let room = |screen_length: i32, length: f64| f64::from(screen_length - 2 * screen.margin()) / (length * screen.scale);
        zoom.min(room(screen.width, size.0)).min(room(screen.height, size.1)).clamp(0.6, 2.5)
    }
}

/// Round numbers hold a zoom that comes close, and let go of it softly.
fn snapped(zoom: f64) -> f64 {
    const HOLDS: f64 = 0.015; // as far as it is exactly the round number
    const ENDS: f64 = 0.03; // from here on it doesn't change anything
    let Some(round) = [0.75, 0.9, 1.0, 1.1, 1.25, 1.5, 1.75, 2.0].into_iter().find(|round| (zoom - round).abs() < ENDS) else { return zoom };
    let away = zoom - round;
    round + away.signum() * ((away.abs() - HOLDS).max(0.0) * ENDS / (ENDS - HOLDS))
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
        assert_eq!(Screen { width: 1080, height: 1872, scale: 1.25, ..MAIN }.fit(COMPACT, 2.5), (1050, 519)); // on its side
        assert_eq!(Screen { width: 1080, height: 1872, scale: 1.25, ..MAIN }.fit((320.0, 320.0), 2.5), (1000, 1000));
    }

    #[test]
    fn enlarges_the_page_for_a_large_screen() {
        let whole = |width, height, scale| (Screen { width, height, scale, ..MAIN }.whole() * 100.0).round();
        assert_eq!([whole(1920, 1080, 1.0), whole(1366, 768, 1.0), whole(2560, 1440, 1.0), whole(3840, 2160, 1.5), whole(3440, 1440, 1.0)], [120.0, 100.0, 160.0, 160.0, 160.0]);
        assert_eq!(whole(1080, 1920, 1.0), 100.0); // on its side it is not wide enough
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
    fn follows_the_mouse_while_it_is_resized() {
        let (place, size) = (MAIN.spot(0, (364, 180)), (364, 180)); // at the bottom right: 1544, 840
        let pull = |edges, across, down| {
            let grip = Grip::new(edges, (500, 500), place, size, 1.0, 0).unwrap();
            let zoom = grip.zoom((500 + across, 500 + down), &MAIN, COMPACT);
            (zoom, MAIN.resized(grip, COMPACT, zoom))
        };
        assert_eq!(pull(LEFT_EDGE, 0, 90), (1.0, (place, size))); // only its own direction counts
        let (zoom, (at, now)) = pull(LEFT_EDGE, -150, 0);
        assert!((zoom - 514.0 / 364.0).abs() < 0.001);
        assert_eq!((at.0 + now.0, at.1 + now.1), (1908, 1020)); // the other corner stays
        assert_eq!(now.0, 514);
        let (_, (at, now)) = pull(TOP_EDGE, 7, -117);
        assert_eq!((at.1, now.1, at.0 + now.0), (840 - 117, 180 + 117, 1908));
        // A corner follows the mouse exactly along the diagonal.
        assert_eq!(pull(LEFT_EDGE | TOP_EDGE, -364, -180), (2.0, ((1180, 660), (728, 360))));
        // The right edge, with only the margin left to grow: the window moves away from the edge of the screen.
        let (_, (at, now)) = pull(RIGHT_EDGE, 200, 0);
        assert_eq!((at.0 + now.0, now.0), (1920, 564));
        assert_eq!(pull(LEFT_EDGE, 900, 0).0, 0.6);
        assert_eq!(pull(LEFT_EDGE, -900, 0).0, 2.5);
        // A detached one stays at its top left, wherever its corner is.
        let grip = Grip::new(RIGHT_EDGE, (0, 0), (100, 50), (455, 225), 1.25, LEFT | TOP).unwrap();
        let zoom = grip.zoom((91, 999), &MAIN, COMPACT);
        assert_eq!((zoom, MAIN.resized(grip, COMPACT, zoom)), (1.5, ((100, 50), (546, 270))));
        assert_eq!(grip.zoom((0, 0), &MAIN, COMPACT), 1.25);
        // No bigger than the screen, and a circle stays one.
        let low = Screen { height: 500, ..MAIN };
        let zoom = grip.zoom((5000, 0), &low, (320.0, 320.0));
        let (_, now) = low.resized(grip, (320.0, 320.0), zoom);
        assert!(now.0 == now.1 && now.1 == 500 - 24, "{now:?}");
        for bad in [0, 3, 12, 15, 16, 255] {
            assert_eq!(Grip::new(bad, (0, 0), (0, 0), (1, 1), 1.0, 0), None);
        }
    }

    #[test]
    fn a_window_partly_off_the_screen_stays_there_while_it_is_resized() {
        for (edges, place, way, fixed) in [(LEFT_EDGE, (1700, 400), (-6, 0), (2064, 400)), (LEFT_EDGE, (1700, 400), (18, 0), (2064, 400)), (RIGHT_EDGE, (-150, 400), (18, 0), (-150, 400)), (TOP_EDGE, (800, 950), (0, -12), (800, 1130))] {
            let grip = Grip::new(edges, (0, 0), place, (364, 180), 1.0, LEFT | TOP).unwrap();
            let zoom = grip.zoom(way, &MAIN, COMPACT);
            let (at, now) = MAIN.resized(grip, COMPACT, zoom);
            assert_ne!(now, (364, 180));
            assert_eq!((at.0 + if edges == LEFT_EDGE { now.0 } else { 0 }, at.1 + if edges == TOP_EDGE { now.1 } else { 0 }), fixed);
        }
    }

    #[test]
    fn round_numbers_hold_the_zoom() {
        assert_eq!([0.74, 1.01, 1.99, 1.25].map(snapped), [0.75, 1.0, 2.0, 1.25]);
        assert_eq!([0.6, 0.8, 1.05, 2.3].map(snapped), [0.6, 0.8, 1.05, 2.3]);
        // Always onwards, without a jump.
        let way: Vec<_> = (600..2500).map(|zoom| snapped(f64::from(zoom) / 1000.0)).collect();
        assert!(way.windows(2).all(|two| two[1] >= two[0] && two[1] - two[0] < 0.0035));
    }

    #[test]
    fn the_bar_sticks_to_the_edges() {
        let lying = (420, 56);
        assert_eq!(MAIN.dock((700, 30), lying), ((700, 6), TOP_EDGE));
        assert_eq!(MAIN.dock((700, 940), lying), ((700, 1032 - 56 - 6), BOTTOM_EDGE));
        assert_eq!(MAIN.dock((700, 500), lying), ((700, 500), 0)); // anywhere else it stays
        assert_eq!(MAIN.dock((20, 500), lying), ((20, 500), 0)); // also beside the left edge
        assert_eq!(MAIN.dock((-300, 2000), lying), ((6, 970), BOTTOM_EDGE)); // all of it comes back to the screen
        let standing = (56, 420);
        assert_eq!(MAIN.dock((20, 300), standing), ((6, 300), LEFT_EDGE));
        assert_eq!(MAIN.dock((1850, 10), standing), ((1920 - 56 - 6, 6), RIGHT_EDGE | TOP_EDGE));
        assert_eq!(MAIN.dock((900, 300), standing), ((900, 300), 0));
        assert_eq!(LEFT_ONE.dock((-1000, -190), (630, 84)), ((-1000, -191), TOP_EDGE)); // in its own scale
    }

    #[test]
    fn finds_room_beside_the_player() {
        let size = (900, 700);
        assert_eq!(MAIN.beside((1544, 280), (364, 740), size), (1544 - 12 - 900, 300));
        assert_eq!(MAIN.beside((12, 280), (364, 740), size), (388, 300));
        assert_eq!(MAIN.beside((12, 12), (364, 180), size), (388, 0)); // no higher than the screen
        assert_eq!(MAIN.beside((700, 100), (364, 740), size), (1020, 120)); // over it if there is no room on either side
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
