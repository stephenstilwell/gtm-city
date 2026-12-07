# Data inventory

| Input | Provenance | Use |
| --- | --- | --- |
| Shoreline-clipped land | [NYC Borough Boundaries](https://data.cityofnewyork.us/d/gthc-hcne) | Public simplified borough land shapes. |
| Official mapped street centerlines | [NYC Planning Digital City Map](https://services5.arcgis.com/GfwWNkhOj9bNBqoJ/ArcGIS/rest/services/DCM_Street_Center_Line/FeatureServer) | Public linework inside the playable bounds. Mapped streets may include unbuilt streets. |
| Subway station complexes | [MTA Stations and Complexes](https://data.ny.gov/d/5f5g-n3cz) | Public names, routes and locations. |
| Estimated subway station entries | [MTA Hourly Ridership 2020–2024](https://data.ny.gov/d/wujg-7c2s) | Sum of estimated subway entries by complex on October 15, 2024. All hour and fare classes included, excluding non-subway modes. |
| District anchor, station selection | Project planning anchors and nearest geographic station | Inference. District boundaries and audience movement are outside this calculation. |
| Demo accounts, signal categories, and events | Fictional project fixture | Makes the public scenario playable with zero provider calls. |
| Private company evidence | ZoomInfo Search Companies via MCP or Standard App OAuth | Exact-domain match against a user-selected cohort. Private snapshot aliases vendor IDs and removes organization names and fields. |
| Private signal evidence | ZoomInfo company signals MCP import | Recent signal presence by matched company, within 90 days as of import. Roadmap calls for topic relevance and verified event windows. |
| Campaign costs, conversion, ACV | Model and editable scenario inputs | Generate simulated expected pipeline. These values are not quotes, observed performance, or forecasts calibrated on a real campaign. |

Run `npm run data:nyc` to refresh the snapshot from publisher endpoints. The ridership date is pinned. Current station and street geometry is fetched at refresh time, so coverage can differ when the upstream data changes. NYC Open Data and MTA attribution appear in the product.

## Evaluated for expansion

- [MTA origin-destination estimates](https://data.ny.gov/d/jsu2-fbtj) are a stronger basis for travel corridors and timing. They estimate trips across all riders. Combine with account data at a district level under separate provenance.
- [MTA hourly ridership beginning 2025](https://data.ny.gov/d/5wq4-mkjj) can support weekday and hour filtering instead of the fixed historical date.
- [NYC PLUTO](https://data.cityofnewyork.us/d/64uk-42ks) has land use and building characteristics. It can distinguish commercial floor space near a venue from general density.
- [U.S. Census County Business Patterns](https://www.census.gov/programs-surveys/cbp.html) gives establishment counts across industries and published geographies. Use this to contextualize coverage of the commercial cohort.
- [NYC Tech Week](https://www.tech-week.com/) is an example of an event calendar for an explicit date and audience join. Use organizer-provided data and permitted reuse. Attendance and individual participation require separate evidence.
- ZoomInfo hierarchy can group subsidiaries before pipeline deduplication. Technographic filters could narrow fit, paid enrichment could confirm HQ or location, and authorized CRM outcomes could calibrate stage conversion. The first replay uses manual district assignments.
