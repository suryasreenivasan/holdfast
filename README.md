# Holdfast

**Send wind, rain, lightning and hurricanes at three real kinds of structure, and see the parts that keep each one standing.** The Golden Gate Bridge, the Burj Khalifa and an ordinary house are built in 3D from published dimensions. Pick some weather, pick a part, and the camera flies to it, opens it up and shows it working. Then take that part away and see what changes.

**[Open it](https://suryasreenivasan.github.io/holdfast/)**

![The Golden Gate Bridge standing above a layer of fog, with a panel listing the parts that protect it](docs/bridge-fog.jpg)

It runs in the browser on a computer or a phone, with nothing to install.

## What you can do

| Action | Mouse or touch | Keyboard |
| --- | --- | --- |
| Look around | drag | arrow keys, with the view selected |
| Zoom | wheel or pinch | `+` `-` |
| Choose a structure, weather or part | press it, or press a numbered pin | `Tab`, then `Enter` |
| Change the strength | slider | arrow keys on the slider |
| Take a part away, or put it back | the button under the explanation | `Tab`, then `Enter` |
| Go back | the arrow at the top of the panel | `Escape` |

There are nine kinds of weather: clear, wind, rain, hurricane, lightning, heat, snow, fog, and earthquake as an extra (it isn’t weather, and the page says so). Things worth trying:

- **House, hurricane, Roof straps.** Remove the small steel straps and watch the roof go.
- **Burj Khalifa, wind, A stepped shape.** Swap in a plain tower and the swirls behind it line up.
- **Golden Gate Bridge, wind, Bracing underneath.** Take out the steel that was added after the storm of 1951.
- **House, snow, Insulated attic.** Remove the insulation and an ice dam grows along the gutter.

![A house in a hurricane with its roof straps removed and its roof gone](docs/house-roof.jpg)
![A plain tower in the place of the Burj Khalifa, with swirls of air lined up behind it from top to bottom](docs/burj-plain.jpg)
![The deck of the Golden Gate Bridge from below, with the added bracing in gold](docs/bridge-bracing.jpg)
![A cut-open attic in the snow, with heat rising and icicles on the gutter](docs/house-snow.jpg)
![The Burj Khalifa rising out of fog](docs/burj-fog.jpg)

## What is simplified

This is an explainer, not an engineering tool. It doesn’t calculate forces, and it can’t tell you whether a building would survive a storm.

- Main dimensions come from the sources below. Details, surroundings and the inside of the walls are simplified.
- Movement is exaggerated so that you can see it. The page says so when it happens.
- The bridge’s sideways movement is **our estimate**: about 2 m at 70 mph (the 1982 storm bowed it by 6 to 7 ft), four times as much for double the wind, and never more than the 27.7 ft (8.4 m) limit the bridge district gives.
- We found no reliable figure for how far the Burj Khalifa sways, so there isn’t one. The page gives its natural rhythm, about 11 seconds, instead.
- We found no reliable source on lightning and the Golden Gate Bridge, and the page says that too.
- Hurricanes don’t form near Dubai and almost never reach San Francisco, and it doesn’t snow in Dubai. Those are marked as what-ifs.
- What happens when a part is removed is an example, not a prediction. Rust and melting are sped up.

## How it works

Plain HTML, CSS and JavaScript with [three.js](https://threejs.org) (included, MIT licence). There is no build step, and no models, photos or textures are downloaded: every shape and surface is made by the code.

- [`js/house.js`](js/house.js), [`js/bridge.js`](js/bridge.js) and [`js/burj.js`](js/burj.js) build the three structures and everything that can be shown or removed.
- [`js/kit.js`](js/kit.js) holds one material used by almost everything. It can get wet, form puddles, collect snow where the sky can see it, be cut open, and fade into haze or a bank of fog.
- [`js/world.js`](js/world.js), [`js/sky.js`](js/sky.js), [`js/precip.js`](js/precip.js) and [`js/water.js`](js/water.js) make the sky, light, rain, snow, lightning and sea. A picture of the scene taken from straight above tells the rain and snow what is under cover.
- [`js/features.js`](js/features.js) has every explanation next to its sources.

The picture gets simpler by itself if the device is slow. On a laptop with Intel UHD graphics, at 1366 x 768 and with another 3D program open, it settled at 50 to 60 frames a second in the heaviest weather. Lightning brightens the sky slowly and never flashes quickly. With reduced motion turned on, the flashes, the sway and the camera flights stop.

## Run it and check it

```
python serve.py
```

Then open http://127.0.0.1:8876. The checks need Python and Edge or Chrome, nothing else:

```
python dev/test_text.py        words, sources, links
python dev/test_page.py        the page itself, in eleven short parts
python dev/speed.py bridge     frame rate on this computer
python dev/pictures.py         takes the pictures above again
```

It has been checked in Edge. It hasn’t been tried on a real phone or in Safari.

## Sources

**The house**

- [Saffir-Simpson hurricane wind scale](https://www.nhc.noaa.gov/aboutsshws.php), US National Hurricane Center
- [Continuous load path from roof to foundation](https://basc.pnnl.gov/resource-guides/continuous-load-path-provided-connections-roof-through-wall-foundation), Building America Solution Center, PNNL
- [Home Builder’s Guide to Coastal Construction, P-499 (sheets 10 and 17)](https://www.fema.gov/sites/default/files/2020-08/fema499_2010_edition.pdf), FEMA
- [Hurricanes and high winds overview](https://basc.pnnl.gov/information/hurricanes-and-high-winds-overview), Building America Solution Center, PNNL
- [Taking Shelter from the Storm, P-320](https://www.fema.gov/sites/default/files/documents/fema_rsl_fema-p-320-taking-shelter-from-the-storm_042025.pdf), FEMA
- [Study of wind uplift on hip and gable roofs](https://par.nsf.gov/servlets/purl/10343911), US National Science Foundation public access repository
- [Step flashing and kick-out flashing](https://bsesc.energy.gov/energy-basics/kick-out-flashing-roof-wall-intersections), Building Science Education, US Department of Energy
- [Common flashing details](https://buildingscience.com/documents/information-sheets/common-flashing-details), Building Science Corporation
- [Insulation](https://www.energy.gov/energysaver/insulation), US Department of Energy
- [Attic air sealing, insulating and ventilating to prevent ice dams](https://basc.pnnl.gov/information/attic-air-sealing-insulating-and-ventilating-ice-dam-prevention), Building America Solution Center, PNNL
- [Snow Load Safety Guide, P-957](https://www.wbdg.org/FFC/DHS/femap957.pdf), FEMA
- [Protecting foundations from frost](https://www.finehomebuilding.com/project-guides/foundations-and-masonry-work/protecting-foundations-from-frost), Fine Homebuilding
- [Sill plates and anchor bolts (how2013)](https://www.fema.gov/sites/default/files/2020-07/how2013_sill_plates.pdf), FEMA
- [Lightning safety: protecting a house](https://www.weather.gov/gyx/LightningAwarenessWeekFriday), US National Weather Service, Gray, Maine
- [Technical Bulletin 8: corrosion of metal connectors near the coast](https://corpuschristitx.gov/media/edrogkxb/devser-tb-8-rev.pdf), FEMA (copy at corpuschristitx.gov)

**The Golden Gate Bridge**

- [Design and construction statistics](https://www.goldengate.org/bridge/history-research/statistics-data/design-construction-stats/), Golden Gate Bridge District
- [How the bridge vibrates](https://www.goldengate.org/exhibits/how-the-bridge-vibrates/), Golden Gate Bridge District
- [Resisting the twisting](https://www.goldengate.org/exhibits/resisting-the-twisting/), Golden Gate Bridge District
- [Bridge closures over the years](https://www.goldengate.org/bridge/history-research/moments-events/bridge-closures-over-the-years/), Golden Gate Bridge District
- [Bridge sounds during high wind events](https://www.goldengate.org/district/district-projects/suicide-deterrent-net/bridge-sounds-during-high-wind-events/), Golden Gate Bridge District
- [Major bridge improvements](https://www.goldengate.org/bridge/bridge-maintenance/major-bridge-improvements/), Golden Gate Bridge District
- [Fog, steel, salt, rust and paint](https://www.goldengate.org/exhibits/fog-steel-salt-rust-and-paint/), Golden Gate Bridge District
- [Painting the bridge](https://www.goldengate.org/bridge/bridge-maintenance/painting-the-bridge/), Golden Gate Bridge District
- [Foghorns and beacons](https://www.goldengate.org/bridge/history-research/bridge-features/foghorns-beacons/), Golden Gate Bridge District
- [Seismic isolation](https://www.goldengate.org/exhibits/seismic-isolation/), Golden Gate Bridge District
- [Wind speed and wind pressure](https://www.goldengate.org/exhibits/wind-speed-and-wind-pressure/), Golden Gate Bridge District
- [Could a hurricane ever strike Southern California?](https://www.earthdata.nasa.gov/news/data-user-stories/could-hurricane-ever-strike-southern-california), NASA Earthdata

**The Burj Khalifa**

- [Engineering the World’s Tallest: Burj Dubai (Baker, Korista and Novak, 2008)](https://archive.org/details/engineering-the-worlds-tallest-building), Council on Tall Buildings and Urban Habitat
- [Vortices and tall buildings: a recipe for resonance (Irwin, 2010)](https://physicstoday.aip.org/quick-study/vortices-and-tall-buildings-a-recipe-for-resonance), Physics Today
- [Form follows physics (2016)](https://www.structuremag.org/article/form-follows-physics/), STRUCTURE magazine
- [A tall adventure: the Burj Khalifa](https://www.iccsafe.org/building-safety-journal/bsj-technical/a-tall-adventure-the-burj-khalifa-the-worlds-tallest-structure/), Building Safety Journal, International Code Council
- [Detail: Burj Khalifa curtain wall](https://www.architectmagazine.com/technology/architectural-detail/detail-burj-khalifa-curtain-wall_o), ARCHITECT magazine
- [Silicones on the world’s tallest tower](https://www.bdcnetwork.com/silicones-dow-corning-solve-high-altitude-technical-challenges-worlds-tallest-tower), Building Design + Construction, with Dow Corning
- [Interview with Bill Baker, structural engineer](https://newatlas.com/william-baker-interview-burj-khalifa/50751/), New Atlas
- [Burj Khalifa: what we learned](https://skyscraper.org/burj-khalifa-what-we-learned/), The Skyscraper Museum
- [The Dubai rain of April 2024](https://www.ecmwf.int/node/29144), European Centre for Medium-Range Weather Forecasts

## Licence

MIT. See [LICENSE](LICENSE). three.js has its own copy in [`vendor/three`](vendor/three).
