# Data inventory

| Input | Provenance | Use |
| --- | --- | --- |
| Shoreline-clipped land | [NYC Borough Boundaries](https://data.cityofnewyork.us/d/gthc-hcne) | Public simplified borough land shapes. |
| Opening photograph | [Brooklyn Bridge by Bpp88520, CC0](https://commons.wikimedia.org/wiki/File:NY_brooklyn_bridge.png) | Compressed 1280-pixel photograph for the Field Guide. Used as visual context. |
| Official mapped street centerlines | [NYC Planning Digital City Map](https://services5.arcgis.com/GfwWNkhOj9bNBqoJ/ArcGIS/rest/services/DCM_Street_Center_Line/FeatureServer) | Public linework inside the playable bounds. Mapped streets may include unbuilt streets. |
| Subway station complexes | [MTA Stations and Complexes](https://data.ny.gov/d/5f5g-n3cz) | Public names, routes and locations. |
| Subway service lines | [MTA Subway Service Lines](https://catalog.data.gov/dataset/mta-subway-service-lines) | Public service geometry on the transit lens. Lines show service geography, without modeling station-to-station travel or rider jobs. |
| Building geometry and roof height | [NYC Building Footprints](https://data.cityofnewyork.us/d/5zhs-2jue) | 437 tall-building roof outlines in the launch area, with heights in feet. The pitched view exaggerates and caps heights for legibility. Colored district columns label the active lens count. |
| Estimated subway station entries | [MTA Hourly Ridership 2020–2024](https://data.ny.gov/d/wujg-7c2s) | Sum of estimated subway entries by complex on October 15, 2024. All hour and fare classes included, excluding non-subway modes. |
| District anchor, station selection | Project planning anchors and nearest geographic station | Inference. District boundaries and audience movement are outside this calculation. |
| Demo accounts, signal categories, and events | Fictional project fixture | Includes sector, size, trigger type and age, wave windows, and assumed guest rates. The Ship Week challenge is inspired by the campaign described by Henry Schuck. All challenge outcomes are simulations. |
| Private company evidence | ZoomInfo Company Search and Enrich via MCP or standard-app domain search | Exact verified HQ ZIP buckets for redeemed records or operator-specified domain assignments. The snapshot contains aliased account IDs, sector groups, and size bands. |
| Private signal evidence | ZoomInfo Search Scoops and Company Signals via MCP | Joined to ZoomInfo company IDs, classified by provider category, dated, and minimized to kind and age. Recent is at most 90 days at import. |
| Living City developments and technology | Authorized ZoomInfo Scoops, Company Signals, company funding dates and positive technology filters, or public fictional bulletins | Private developments retain normalized kind, date, and source. Technology families guide discovery. Private campaign days advance from the capture. |
| Parent relationship | ZoomInfo Enrich Companies, when present | Imported parent IDs are replaced with a local alias shared by known related companies. Audiences can include subsidiaries independently. Opportunity math treats the known group as one buyer. |
| Buyer-role coverage | ZoomInfo Contact Search preview or first-party role code | Broad inferred roles inform dinner ordering. ZoomInfo contact names, IDs, and titles are excluded from the snapshot. |
| First-party cohort and CRM outcomes | Browser-local CSV imports | The cohort uses session account aliases. Aggregate conversion counts, spend and wins are displayed separately from modeled pipeline. Applying a suggested conversion input is optional. |
| Custom commercial event | User-provided planning inputs | Sector, dates, district and visiting audience assumption affect campaign timing, projected attendance and optimization. Labels are user-supplied and do not imply independent verification. |
| Campaign costs, conversion, ACV | Model and editable scenario inputs | Generate simulated expected pipeline. Founder plans can substitute user quotes and apply a local CRM calibration. The Founder’s Table uses a published room capacity and minimum as research inputs alongside an assumed allowance. [Planning methods](planning.md). |

Run `npm run data:nyc` to refresh the snapshots from publisher endpoints. The ridership date is pinned. Station, route and street geometry are fetched at refresh time, so coverage can differ when upstream data changes. NYC Open Data and MTA attribution appear in the product.

## Evaluated for expansion

- [MTA origin-destination estimates](https://data.ny.gov/d/jsu2-fbtj) are a stronger basis for travel corridors and timing. They estimate trips across all riders. Combine with account data at a district level under separate provenance.
- [MTA hourly ridership beginning 2025](https://data.ny.gov/d/5wq4-mkjj) can support weekday and hour filtering instead of the fixed historical date.
- [NYC PLUTO](https://data.cityofnewyork.us/d/64uk-42ks) has land use and building characteristics. It can distinguish commercial floor space near a venue from general density.
- [U.S. Census County Business Patterns](https://www.census.gov/programs-surveys/cbp.html) gives establishment counts across industries and published geographies. Use this to contextualize coverage of the commercial cohort.
- [NYC Tech Week](https://www.tech-week.com/) is an example of an event calendar for an explicit date and audience join. Use organizer-provided data and permitted reuse. Attendance and individual participation require separate evidence.
- ZoomInfo hierarchy can group subsidiaries before pipeline deduplication. Technographic filters could narrow fit, paid enrichment could confirm HQ or location, and authorized CRM outcomes could calibrate stage conversion. The first replay uses manual district assignments.
