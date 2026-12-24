# Changelog

What's new in Find Mr. Wiggles. Each version is published as a [GitHub Release](https://github.com/TheStephLab/find-mr-wiggles/releases) as soon as it reaches `main`, which is also when it goes live at https://thestephlab.github.io/find-mr-wiggles/. The game shows the live version on its home screen and in Settings, with a link to its notes.

## 1.2.0 - 2026-12-24

### New

- **Bonus finds and a Logbook.** Every scene now has its own named pigeon (Platform Percy, Captain Coo, Duchess Plumington, Crumbs and Pom-Pom), and **Slippery Sid**, a cheeky burglar, sneaks up to a stall, grabs something and bolts with a police officer in pursuit. Tap either one to log it in the new **Logbook** (home screen or pause menu); it never counts as a wrong guess. The Logbook also tracks eight achievements, from *Bird Spotter* to *Seen It All*.
- **Zoom in to see more.** Scenery now reveals extra detail as you zoom in, and stays light and fast from a distance:
  - Floors gain tile grout, bevels and hairline cracks, props catch the light along their edges, and clothes show weave and folds.
  - Kiosk shelves fill with scored loaves, lidded coffee cups, jars of sweets, labelled bottles, buckets of flowers and rows of books, and the counters get a till.
  - Zoom closer still to read price tags and a little menu.
  - Shop windows show goods that suit each shop: socks on a washing line at Odd Socks, teddies at Cloudberry Toys, hats, books, clocks, spools of thread and more. Upstairs windows have curtains and a lamp, and the front door has an OPEN sign.
- **Real departures at Skyhaven International.** Zoom in on a flight screen and it lists departures with times, flight numbers, destinations and gates. Each status (Boarding, Final call, Departed, On time) follows the real aircraft at that gate. Gate desks show the flight, its departure time and how many people have boarded.
- **Whistlebury Junction's departures board** shows each train's calling points and number of coaches when you zoom right in.

### Fixed

- **No more crowds at the escalators** in Copperleaf Galleria and Whistlebury Junction. Every escalator is now boarded one at a time from a short, orderly line, as at Skyhaven International.
  - Riders wait their turn at the top step instead of wandering off when it's busy.
  - Nobody walks onto a moving escalator without riding it.
  - Shoppers in the galleria change floors less often.
  - On Expert, the crowd at the galleria's escalator tops is down from 15-25 people to a handful.

## 1.1.1 - 2026-12-23

### Improved

- **Both Arrivals escalators get used.** People heading down now notice who else is about to join each line and split between the two escalators, instead of most of them picking the nearer one.
- **Fewer trips between floors at Skyhaven International.** Most travellers now find something to do on the floor they are on, so security and the escalators stay busy without being swamped, even on Expert.

### Fixed

- At Skyhaven International, crowds no longer build up around the Arrivals and Departures escalators or in the security area after a minute or two, at any difficulty. Travellers through security now walk straight on to the escalators instead of jostling for one spot behind each scanner, switch between the two Departures lines with a step sideways, and lines no longer stall when two people join them at the same moment.
- Zooming out no longer sometimes leaves the scenery floating on a dark grey floor. If the browser throws away the game's floor picture to save memory, the game now notices and draws it again, and it frees old pictures straight away so this happens far less often.

## 1.1.0 - 2026-12-23

### New

- **See what's new.** The home screen and Settings now show which version of Find Mr. Wiggles is live, with links to these release notes and to every earlier version. After an update, a "New" badge appears once, until you open the notes.
- **Finer close-ups.** Zoom right in to see woven cloth, stitched hems and shoulders, trouser creases, eyelashes, nostrils, finger lines and individual strands of hair, on everyone in the crowd: Mr. Wiggles and his look-alikes included.
- **Sharper screens.** On very high-density phone screens the game can now draw at the screen's full 3x resolution when the phone keeps up (it was capped at 2.5x).

### Improved

- **Calmer escalators at Skyhaven International.** Crowds no longer pile up at Departures and Arrivals after the first half minute. Each now has two escalators, boarded one at a time from orderly lines, with roped lanes for Arrivals. People pick the shorter line, and do something else if every line is full. Greeters wait beside the Arrivals escalators instead of in front of them, and security is a little quicker.
- **Smoother on phones.** Busy scenes now hold close to 60 frames a second on mid-range phones in emulated tests, and stutter far less while panning and zoomed in.
- **Adapts to your device.** Slower phones lower the drawing resolution a step at a time instead of stuttering, and raise it again when they can.
- **Kinder to batteries.** 90-144 Hz screens are paced to 60 frames a second, and a flick glides the same distance on every screen.
- **Lighter scenery.** Trains standing at a platform, the departures board and the "Who am I looking for?" portrait no longer redraw every frame.
- **Faster crowds.** The crowd simulation runs about 40% faster and behaves exactly as before.

### Fixed

- At Skyhaven International, some travellers tried to reach the Departures escalators through the walls of the security area and got stuck beside it. Everyone now goes through the scanners.

## 1.0.0 - 2026-11-02

The first version, live before versions were published as GitHub Releases.

- Five fictional locations to search: Whistlebury Junction, Skyhaven International, Copperleaf Galleria, Little Lantern Market and Bramblewick Fairground.
- Tilted 3D perspective scenes with upper concourses, escalators, trains, planes and a moving fairground.
- Living crowds that walk, queue, sit, shop, board and play, with Mr. Wiggles always somewhere in view.
- Five difficulty levels, from Relaxed to Expert, with growing crowds of look-alikes.
- Hints, stars, best times and unlocks, saved on your device.
- Touch, mouse and keyboard play, screen-reader announcements, calmer crowds and offline play as an installable app.
