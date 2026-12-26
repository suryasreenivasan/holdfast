# Holdfast

**Send hurricanes, earthquakes, tsunamis and floods at famous structures and an ordinary house. See the parts that keep each one standing, and what happens when they can’t.** The Golden Gate Bridge, the Burj Khalifa, the Eiffel Tower, the Leaning Tower of Pisa, the Great Pyramid and a house are built in 3D from published dimensions. Pick some weather, pick a part, and the camera flies to it, opens it up and shows it working. Take that part away and see what changes. Then push the slider all the way, and put the place back together with one button.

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
| Hide everything but the picture | **Hide most UI**, at the top | `H`, and `H` or `Escape` to bring them back |
| Repair everything | **Restore**, which appears once something is broken | `Tab`, then `Enter` |
| Go back | the arrow at the top of the panel | `Escape` |

There is clear weather, wind, rain, hurricane, lightning, heat, snow and fog, and three things that aren’t weather: earthquake, tsunami and flash flood. At the strength where a disaster gets out of hand, the page plays a film of it by itself. **Back to 3D** returns to the live picture. Things worth trying:

- **House, hurricane, all the way up.** At Category 5 the fence goes first, then the roof, the ceiling and the walls.
- **House, earthquake.** The ground moves as it was recorded at El Centro, California, in 1940. The slider goes from 3 to 9.5 on the Richter scale. Chimneys fall first.
- **Golden Gate Bridge, earthquake.** On this page it holds up to 8.3, which is what its earthquake work is designed for. Beyond that, the road falls. That part is imagined.
- **Leaning Tower of Pisa, earthquake, Soft ground.** Put the tower on hard rock and it shakes much harder.
- **Eiffel Tower, hurricane, Mostly holes.** Cover the open iron with sheets and the wind gets hold of it.
- **Great Pyramid, earthquake, The missing white skin.** Put the smooth white stone back.
- **Golden Gate Bridge, tsunami.** Start with the real one of 1964, just under 4 ft high, and end with the 250-foot wave of a disaster film.
- **House, hurricane, Roof straps.** Remove the small steel straps and watch the roof go.
- **Burj Khalifa, wind, A stepped shape.** Swap in a plain tower and the swirls behind it line up.
- **Golden Gate Bridge, wind, Bracing underneath.** Take out the steel that was added after the storm of 1951.
- **House, snow, Insulated attic.** Remove the insulation and an ice dam grows along the gutter.

![The Eiffel Tower on a clear day, with a panel listing the parts that explain it](docs/eiffel-tower.jpg)
![The feet of the Eiffel Tower, with the ground cut open to show how far down they go](docs/eiffel-feet.jpg)
![The Tower of Pisa losing its columns in an imagined earthquake](docs/pisa-quake.jpg)
![The ground under the Tower of Pisa cut open, with drains leading the water away](docs/pisa-drains.jpg)
![The Great Pyramid cut open, with the King’s Chamber lit up and empty rooms above it](docs/pyramid-rooms.jpg)
![The Great Pyramid with its smooth white stone put back](docs/pyramid-white.jpg)
![The house coming apart in a Category 5 hurricane, with the roof already gone](docs/house-broken.jpg)
![The Golden Gate Bridge hit by the imagined giant wave of a disaster film](docs/bridge-wave.jpg)
![The house after a very strong earthquake](docs/house-quake.jpg)
![The Burj Khalifa with broken windows and falling pieces in an imagined earthquake](docs/burj-quake.jpg)
![A house in a hurricane with its roof straps removed and its roof gone](docs/house-roof.jpg)
![A plain tower in the place of the Burj Khalifa, with swirls of air lined up behind it from top to bottom](docs/burj-plain.jpg)
![The deck of the Golden Gate Bridge from below, with the added bracing in gold](docs/bridge-bracing.jpg)
![A cut-open attic in the snow, with heat rising and icicles on the gutter](docs/house-snow.jpg)
![The Burj Khalifa rising out of fog](docs/burj-fog.jpg)

## Films

Short films, rendered in Blender from the same models and the same physics as the page. They play on the page when the slider reaches the strength they show, and have no sound. The damage to the famous structures is imagined.

| Category 5 hurricane | Very strong earthquake | Tsunami, 3 m deep |
| --- | --- | --- |
| [![The roof of a house torn off in a hurricane](film/house-hurricane.jpg)](film/house-hurricane.mp4) | [![A house collapsing in an earthquake](film/house-quake.jpg)](film/house-quake.mp4) | [![A house carried away by brown water](film/house-tsunami.jpg)](film/house-tsunami.mp4) |

| Bridge, Category 5 hurricane | Bridge, magnitude 9.5 | Bridge, a disaster film’s 76 m wave |
| --- | --- | --- |
| [![The road of the Golden Gate Bridge breaking up in a storm](film/bridge-hurricane.jpg)](film/bridge-hurricane.mp4) | [![The road of the Golden Gate Bridge falling beside a tower](film/bridge-quake.jpg)](film/bridge-quake.mp4) | [![A giant green wave reaching the Golden Gate Bridge](film/bridge-tsunami.jpg)](film/bridge-tsunami.mp4) |

| Burj Khalifa, a very strong earthquake | Eiffel Tower, magnitude 9.5 |
| --- | --- |
| [![Glass and slabs falling from the Burj Khalifa](film/burj-quake.jpg)](film/burj-quake.mp4) | [![The top of the Eiffel Tower breaking off](film/eiffel-quake.jpg)](film/eiffel-quake.mp4) |

| Tower of Pisa, magnitude 9.5 | Great Pyramid, magnitude 9.5 |
| --- | --- |
| [![The Tower of Pisa coming apart](film/pisa-quake.jpg)](film/pisa-quake.mp4) | [![Stones and dust sliding down the Great Pyramid](film/pyramid-quake.jpg)](film/pyramid-quake.mp4) |

## What is simplified

This is an explainer, not an engineering tool. It doesn’t work out the real forces on a building, and it can’t tell you whether a building would survive a storm.

- Main dimensions come from the sources below. Details, surroundings and the inside of the walls are simplified.
- Plants, stones, lamps, parked cars and lit windows around the structures show what kind of place it is. They are scattered by the code, not copied from a map.
- Movement is exaggerated so that you can see it. The page says so when it happens.
- The bridge’s sideways movement is **our estimate**: about 2 m at 70 mph (the 1982 storm bowed it by 6 to 7 ft), four times as much for double the wind, and never more than the 27.7 ft (8.4 m) limit the bridge district gives.
- We found no reliable figure for how far the Burj Khalifa sways, so there isn’t one. The page gives its natural rhythm, about 11 seconds, instead.
- **Everything that breaks is an example.** The order and the strength at which parts let go are our own choices, guided by the official damage scales. How the pieces fall comes from a physics simulation. We found no study of how the famous structures would fail, so their damage is imagined, and the page says so.
- The earthquake is one real recording. Other magnitudes use the same movement made larger or smaller, about double for each whole number. Scientists now mostly use newer scales than Richter’s that give similar numbers.
- The bridge’s strengthening is designed for an earthquake like the one of 1906, which the bridge district puts at 8.3. Work on the main bridge isn’t finished. The largest earthquake ever measured was 9.5, on a fault almost 1,000 miles long. Nobody has shown that the bridge would survive that, so the page doesn’t claim it.
- We found no official figure for how far the Eiffel Tower sways, and no figures for wind or deep water at the Tower of Pisa. The page says so.
- We found no reliable source on lightning and the Golden Gate Bridge, the Tower of Pisa or the pyramid, and the page says that too.
- Hurricanes don’t form near Dubai and almost never reach San Francisco, and it doesn’t snow in Dubai. The largest wave at the bridge and the deep water in Dubai can’t really be expected either. All of these are marked as what-ifs.
- What happens when a part is removed is an example, not a prediction. Rust and melting are sped up.

## How it works

Plain HTML, CSS and JavaScript with [three.js](https://threejs.org) (included, MIT licence). There is no build step, and no models, photos or textures are downloaded: every shape and surface on the page is made by the code.

- [`js/house.js`](js/house.js), [`js/bridge.js`](js/bridge.js), [`js/burj.js`](js/burj.js), [`js/eiffel.js`](js/eiffel.js), [`js/pisa.js`](js/pisa.js) and [`js/pyramid.js`](js/pyramid.js) build the structures and everything that can be shown or removed. The last three share [`js/site.js`](js/site.js).
- [`js/kit.js`](js/kit.js) holds one material used by almost everything. It can get wet, form puddles, collect snow where the sky can see it, be cut open, and fade into haze or a bank of fog.
- [`js/world.js`](js/world.js), [`js/sky.js`](js/sky.js), [`js/precip.js`](js/precip.js) and [`js/water.js`](js/water.js) make the sky, light, rain, snow, lightning and sea. A picture of the scene taken from straight above tells the rain and snow what is under cover.
- [`js/skins.js`](js/skins.js) makes twelve surfaces when the page opens: concrete, painted steel, wood, shingles, marble, limestone, asphalt, soil, sand, glass, metal and brick. Each holds bumps, roughness and shade. Wet surfaces get darker and shinier.
- [`js/mirror.js`](js/mirror.js) draws the scene a second time, small and upside down, for the sea, floods and wet ground. The waves break it up.
- [`js/lens.js`](js/lens.js) finishes every picture: glow around things that give off light, sun between the clouds and in fog, lamps in the rain, and colours for each weather. Arrows and lines keep their exact colour.
- [`js/surround.js`](js/surround.js), [`js/scatter.js`](js/scatter.js) and [`js/lamps.js`](js/lamps.js) put thousands of plants, stones and lamps around the structures. The same seed puts them in the same spots every time. Things out of view are skipped, and far ones are simpler and fewer.
- [`js/pieces.js`](js/pieces.js) cuts the models into boards, wall sections and deck sections, and plays back how they move. [`js/quake.js`](js/quake.js) holds the El Centro recording.
- The movement itself comes from Blender’s rigid body physics. [`dev/blender`](dev/blender) takes the models out of the page, lets them come apart in each disaster, and saves the path of every piece in [`data`](data). The graphics chip moves the pieces, so hundreds of them cost very little.
- [`js/features.js`](js/features.js) has every explanation next to its sources.

The picture gets simpler by itself if the device is slow. The page has eight quality levels and looks at the time between pictures, 40 at a time, leaving out the four slowest. Over 19 ms (under 53 pictures a second) it goes one level down, and over 34 ms two. After a few seconds of keeping up it tries one level up again, and waits longer if that level was too slow before. If two steps down don’t help, the screen sets the pace, so it goes back up. Reflections, glow, light in the air and the number of plants shrink first, then the picture gets coarser. Only the last level leaves out reflections, glow, light in the air and surface textures.

On a laptop with Intel UHD graphics, at 1366 x 768, it ran at 57 to 60 frames a second in all six places in clear weather, a lightning storm and the strongest hurricane, and in a flood at the house and the bridge. It settled on levels 1 to 6, all with every effect on. The price is sharpness: in storms the house, the bridge and the Eiffel Tower are drawn at 65% of the screen’s width and height and scaled up, and a flood at the house at 57%. Lightning brightens the sky slowly and never flashes quickly. With reduced motion turned on, the flashes, the sway and the camera flights stop, and a film waits as a picture until you press Play. After that, films start by themselves.

## Run it and check it

```
python serve.py
```

Then open http://127.0.0.1:8876. The checks need Python and Edge or Chrome, nothing else:

```
python dev/test_text.py        words, sources, links
python dev/test_page.py        the page itself, in many short parts
python dev/test_effects.py     reflections, glow, light, textures, colours, plants
python dev/speed.py bridge     frame rate on this computer
python dev/cost.py bridge      time each picture takes at the same quality level
python dev/pictures.py         takes the pictures above again
```

To let things break differently, change `dev/blender/plans.py`, then run these with [Blender](https://www.blender.org) 5.3:

```
python dev/blender/export.py house
blender -b --factory-startup --python dev/blender/sim.py -- house wind
blender -b --factory-startup --python dev/blender/film.py -- house-wind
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

- [Seismic retrofit](https://www.goldengate.org/bridge/bridge-projects/seismic-retrofit/), Golden Gate Bridge District
- [Phase III of the strengthening: the main bridge](https://www.goldengate.org/bridge/bridge-projects/seismic-retrofit/phase-iii/), Golden Gate Bridge District
- [What would really happen if a tsunami hit the Bay Area?](https://www.kqed.org/news/10628782/what-would-really-happen-if-a-tsunami-hit-san-francisco), KQED
- [Bridge scour](https://www.usgs.gov/centers/idaho-water-science-center/science/science-topics/bridge-scour), US Geological Survey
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

- [Tsunami hazard on the east coast of the United Arab Emirates (2024)](https://www.mdpi.com/2071-1050/16/23/10665), Sustainability, MDPI
- [Downtown windows shattered by Ike’s strength](https://abc13.com/archive/6388820/), ABC13 Houston
- [Engineering the World’s Tallest: Burj Dubai (Baker, Korista and Novak, 2008)](https://archive.org/details/engineering-the-worlds-tallest-building), Council on Tall Buildings and Urban Habitat
- [Vortices and tall buildings: a recipe for resonance (Irwin, 2010)](https://physicstoday.aip.org/quick-study/vortices-and-tall-buildings-a-recipe-for-resonance), Physics Today
- [Form follows physics (2016)](https://www.structuremag.org/article/form-follows-physics/), STRUCTURE magazine
- [A tall adventure: the Burj Khalifa](https://www.iccsafe.org/building-safety-journal/bsj-technical/a-tall-adventure-the-burj-khalifa-the-worlds-tallest-structure/), Building Safety Journal, International Code Council
- [Detail: Burj Khalifa curtain wall](https://www.architectmagazine.com/technology/architectural-detail/detail-burj-khalifa-curtain-wall_o), ARCHITECT magazine
- [Silicones on the world’s tallest tower](https://www.bdcnetwork.com/silicones-dow-corning-solve-high-altitude-technical-challenges-worlds-tallest-tower), Building Design + Construction, with Dow Corning
- [Interview with Bill Baker, structural engineer](https://newatlas.com/william-baker-interview-burj-khalifa/50751/), New Atlas
- [Burj Khalifa: what we learned](https://skyscraper.org/burj-khalifa-what-we-learned/), The Skyscraper Museum
- [The Dubai rain of April 2024](https://www.ecmwf.int/node/29144), European Centre for Medium-Range Weather Forecasts

**The Eiffel Tower**

- [Origins and construction of the Eiffel Tower](https://www.toureiffel.paris/en/the-monument/history), Official Eiffel Tower site
- [Key figures of the Eiffel Tower](https://www.toureiffel.paris/en/the-monument/key-figures), Official Eiffel Tower site
- [Why does the Eiffel Tower change size?](https://www.toureiffel.paris/en/news/history-and-culture/why-does-eiffel-tower-change-size), Official Eiffel Tower site
- [Lightning and the Eiffel Tower](https://www.toureiffel.paris/en/news/history-and-culture/lightning-and-eiffel-tower), Official Eiffel Tower site
- [Major work to maintain the tower](https://www.toureiffel.paris/en/news/works/major-work-maintain-tower-future), Official Eiffel Tower site
- [Snow and black ice on the Eiffel Tower](https://www.toureiffel.paris/en/news/events/snow-and-black-ice-eiffel-tower-closed-9th-and-10th-february), Official Eiffel Tower site
- [Snow and ice at the Eiffel Tower](https://www.toureiffel.paris/en/news/events/snow-and-ice-eiffel-tower), Official Eiffel Tower site
- [The foundations and basements of the Eiffel Tower](https://www.toureiffel.paris/en/news/history-and-culture/foundations-and-basements-eiffel-tower), Official Eiffel Tower site
- [Paris Under Water: the great flood of 1910](https://www.everand.com/book/182532162/Paris-Under-Water-How-the-City-of-Light-Survived-the-Great-Flood-of-1910), Jeffrey H. Jackson, book page
- [Natural hazards in Paris](https://thinkhazard.org/en/report/16280-france-ile-de-france-paris), ThinkHazard, Global Facility for Disaster Reduction and Recovery

**The Leaning Tower of Pisa**

- [Why the Leaning Tower of Pisa survived strong earthquakes](https://www.bristol.ac.uk/news/2018/may/tower-of-pisa.html), University of Bristol
- [The stabilisation of the Leaning Tower of Pisa](https://www.ingenia.org.uk/articles/the-stabilisation-of-the-leaning-tower-of-pisa/), Ingenia, Royal Academy of Engineering
- [Stabilising the Leaning Tower of Pisa](https://www.ice.org.uk/what-is-civil-engineering/infrastructure-projects/stabilising-the-leaning-tower-of-pisa), Institution of Civil Engineers
- [Stabilising the leaning tower of Pisa (journal article)](https://link.springer.com/article/10.1007/s100640050025), Bulletin of Engineering Geology and the Environment
- [Weather around the Leaning Tower of Pisa](https://link.springer.com/article/10.1007/s007040050104), Theoretical and Applied Climatology
- [Leaning Tower of Pisa tilts a little less](https://www.wral.com/leaning-tower-of-pisa-tilts-a-little-less-but-you-ll-hardly-notice-/18014271/), WRAL News
- [The 1966 flood of the Arno](https://en.wikipedia.org/wiki/1966_flood_of_the_Arno), Wikipedia

**The Great Pyramid of Giza**

- [How the Great Pyramid of Giza withstands earthquakes](https://connectsci.au/news/news-parent/9425/How-the-Great-Pyramid-of-Giza-withstands), ConnectSci, on a 2026 study in Scientific Reports
- [The pyramid of Khufu](https://www.pbs.org/wgbh/nova/pyramid/explore/khufustory.html), NOVA, PBS
- [Karst rock weathering of the Great Pyramid of Giza](https://ojs.zrc-sazu.si/carsologica/article/view/14332), Acta Carsologica
- [Where the casing stones went](https://heritagesciencejournal.springeropen.com/articles/10.1186/s40494-020-0356-9/figures/7), Heritage Science
- [Secrets of the Great Pyramid](https://archaeology.org/issues/online/collection/great-pyramid-of-giza/secrets-of-the-seven-wonders/), Archaeology Magazine
- [Some observations on the layout of the Khufu and Khafre pyramids](https://gizamedia.rc.fas.harvard.edu/documents/lehner_jarce_20_1983.pdf), Mark Lehner, Journal of the American Research Center in Egypt
- [Egyptian sites hit by the October 1992 earthquake](https://www.theartnewspaper.com/1992/12/01/over-150-ancient-and-medieval-egyptian-sites-hit-by-october-earthquake), The Art Newspaper
- [A vanished arm of the Nile helped build the pyramids](https://www.livescience.com/giza-pyramids-built-nile-high-water), Live Science

**Earthquakes, tsunamis and floods**

- [The El Centro recordings of 1940](https://vibrationdata.com/elcentro.htm), Vibrationdata, with data from the Pacific Earthquake Engineering Research Center
- [Magnitude 6.9: the 1940 Imperial Valley earthquake](https://earthquake.usgs.gov/earthquakes/eventpage/ci3365279/executive), US Geological Survey
- [Earthquake magnitude, energy release and shaking intensity](https://www.usgs.gov/programs/earthquake-hazards/earthquake-magnitude-energy-release-and-shaking-intensity), US Geological Survey
- [The 10 largest earthquakes ever recorded](https://www.usgs.gov/media/images/10-largest-earthquakes-ever-recorded), US Geological Survey
- [Can “megaquakes” really happen?](https://www.usgs.gov/faqs/can-megaquakes-really-happen-a-magnitude-10-or-larger), US Geological Survey
- [The severity of an earthquake: the Mercalli scale](https://pubs.usgs.gov/gip/earthq4/severitygip.html), US Geological Survey
- [During a tsunami](https://www.weather.gov/safety/tsunami-during), US National Weather Service
- [Tsunami damage to land structures (RAPSODI deliverable 2, section 2.2.4)](https://www.ngi.no/globalassets/dokumenter/prosjekter/rapsodi/06-rapsodi_deliverable-2_final_ver03.pdf), Norwegian Geotechnical Institute
- [During a flood](https://www.weather.gov/safety/flood-during), US National Weather Service
- [Flood and flash flood definitions](https://www.weather.gov/mrx/flood_and_flash), US National Weather Service

## Licence

MIT. See [LICENSE](LICENSE). three.js has its own copy in [`vendor/three`](vendor/three).
