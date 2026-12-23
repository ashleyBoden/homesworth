import { Link, useLocation } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import styles from "./Results.module.css";
import { useEffect, useMemo, useState } from "react";
import useMediaQuery, { MOBILE_QUERY } from "../hooks/useMediaQuery";
import useSchoolFilter from "../hooks/useSchoolFilter";
import useWiderAmenities from "../hooks/useWiderAmenities";
import { calculateScores } from "../utils/scoring";
import { OverpassAPI, OverpassNearbyAPI } from "../api/OverpassAPI";
import { findNearestAirport, findNearestCities } from "../utils/distance";
import { getLast5Years, housePriceData } from "../utils/prices";
import { formatPostcode } from "../utils/formatting";
import { crimeTrend, summariseCrimeMonths } from "../utils/crime";
import {
  landRegistryUncoveredCountries,
  unavailableMessages,
} from "../constants/dataCoverage";
import { getPostcodeData } from "../api/postcodeAPI";
import { findUnpublishedForce, getCrimeMonths } from "../api/crimeAPI";
import { getLandRegistryData } from "../api/landRegistry";
import HousePricesCard from "../components/results/HousePricesCard";
import ScoreCard from "../components/results/ScoreCard";
import GettingAroundCard from "../components/results/GettingAroundCard";
import CommutingCard from "../components/results/CommutingCard";
import SchoolsCard from "../components/results/SchoolsCard";
import AmenitiesCard from "../components/results/AmenitiesCard";
import CrimeCard from "../components/results/CrimeCard";
import ResultsBottomBar from "../components/results/ResultsBottomBar";
import SearchBar from "../components/SearchBar";
import LoadingScreen from "../components/loading/LoadingScreen";
import { buildLoadingSteps } from "../constants/loadingSteps";
import {
  areaToUseOnHousePriceCard,
  areaToUseAsHeader,
  devLog,
  devLogTable,
} from "../utils/miscFunctions";

const years = getLast5Years();

export default function Results({ criteria, setCriteria }) {
  const location = useLocation();
  const { postcode } = location.state;
  const isMobile = useMediaQuery(MOBILE_QUERY);
  // Mainstream, special or both: what the Schools card shows and scores.
  const [schoolFilter, setSchoolFilter] = useSchoolFilter();
  const [locationData, setLocationData] = useState(null);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [postcodeIOLocality, setPostcodeIOLocality] = useState(null);
  const [postcodeIODistrict, setPostcodeIODistrict] = useState(null);
  const [postcodeIOCounty, setPostcodeIOCounty] = useState(null);

  const [priceData, setPriceData] = useState(null);
  const [landRegistryLocality, setLandRegistryLocality] = useState(null);
  const [landRegistryDistrict, setLandRegistryDistrict] = useState(null);
  const [landRegistryStreetName, setLandRegistryStreetName] = useState(null);
  const [priceAreaName, setPriceAreaName] = useState(null);
  const [priceBelowThreshold, setPriceBelowThreshold] = useState(false);
  const [areaUsed, setAreaUsed] = useState(null);
  // Memoised so changing the weights doesn't hand the charts new data and
  // restart their line animations.
  const housePriceStats = useMemo(
    () =>
      priceData
        ? housePriceData(priceData, {
            postcode: formatPostcode(postcode),
            street: landRegistryStreetName,
            belowThreshold: priceBelowThreshold,
          })
        : null,
    [priceData, postcode, landRegistryStreetName, priceBelowThreshold],
  );
  const { currentPrice, priceChange } = housePriceStats || {};

  // [{ month, crimes }] for 4 months sampled quarterly over the last year,
  // oldest first; `crimes` is null for a month that couldn't be loaded.
  const [crimeMonths, setCrimeMonths] = useState(null);
  // The latest month, when it was left out as not yet published for the area.
  const [crimeUnpublishedMonth, setCrimeUnpublishedMonth] = useState(null);
  // The force's name, when the postcode's police force doesn't publish crime
  // data; no crime is fetched and crime isn't scored.
  const [crimeUnpublishedBy, setCrimeUnpublishedBy] = useState(null);
  const crimeSummary = useMemo(
    () => summariseCrimeMonths(crimeMonths),
    [crimeMonths],
  );
  // Average monthly count across the sampled months; null (unscored) when
  // there's no crime data for the area, as before.
  const total =
    crimeSummary && !crimeSummary.empty ? crimeSummary.average : null;
  const crimeTrendData = useMemo(() => crimeTrend(crimeMonths), [crimeMonths]);

  const [commuteData, setCommuteData] = useState(null);
  const [overpassData, setOverpassData] = useState(null);
  const [overpassApiFailed, setOverpassApiFailed] = useState(false);
  const [crimeFailed, setCrimeFailed] = useState(false);
  const [landRegistryFailed, setLandRegistryFailed] = useState(false);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const postcodeData = await getPostcodeData(postcode);
        setLocationData(postcodeData);
        const { latitude, longitude } = postcodeData.result;
        setPostcodeIODistrict(
          postcodeData?.result?.admin_district.toUpperCase(),
        );
        setPostcodeIOLocality(postcodeData?.result?.admin_ward.toUpperCase());
        setPostcodeIOCounty(postcodeData?.result?.pfa.toUpperCase());
        const country = postcodeData?.result?.country;
        const landRegistryCovered =
          !landRegistryUncoveredCountries.includes(country);

        setCommuteData({
          cities: findNearestCities(latitude, longitude, 3),
          airport: findNearestAirport(latitude, longitude),
        });

        // Each source settles independently so one failure only affects its
        // own card, and its state is set as soon as it settles so the loading
        // screen can tick its step.
        const crime = findUnpublishedForce(postcodeData.result)
          .then((force) =>
            force
              ? { unpublishedBy: force.name }
              : getCrimeMonths(latitude, longitude),
          )
          .then(
            ({ months, unpublishedMonth, unpublishedBy }) => {
              if (unpublishedBy) {
                setCrimeUnpublishedBy(unpublishedBy);
              } else {
                setCrimeMonths(months);
                setCrimeUnpublishedMonth(unpublishedMonth);
              }
            },
            (err) => {
              console.error("Crime API error: ", err);
              setCrimeFailed(true);
            },
          );

        const prices = (
          landRegistryCovered
            ? getLandRegistryData(
                formatPostcode(postcode),
                postcodeData?.result?.admin_district.toUpperCase(),
                years,
              )
            : Promise.resolve(null)
        ).then(
          (landRegistryData) => {
            setPriceData(landRegistryData?.data ?? []);
            setLandRegistryLocality(landRegistryData?.locality);
            setLandRegistryDistrict(landRegistryData?.district);
            setLandRegistryStreetName(landRegistryData?.streetName);
            setAreaUsed(landRegistryData?.areaUsed);
            setPriceAreaName(landRegistryData?.areaName);
            setPriceBelowThreshold(Boolean(landRegistryData?.belowThreshold));
          },
          (err) => {
            console.error("Land Registry error: ", err);
            setLandRegistryFailed(true);
          },
        );

        // Neither rejects: each handles its own failure above.
        await Promise.all([crime, prices]);

        try {
          const overpassJson = await OverpassAPI(latitude, longitude);
          setOverpassData(overpassJson);
          setOverpassApiFailed(false);
        } catch (err) {
          console.error("Overpass API error: ", err);
          setOverpassApiFailed(true);
        }
      } catch (err) {
        console.error("fetchAll error: ", err);
        if (err.notFound) setNotFound(true);
        else setError(err.message);
      }
    };

    fetchAll();
  }, [postcode]);

  // Supermarkets and gyms have their own 5 km search. Desktop shows the two
  // closest, so it searches further out for the second one too; a mobile row
  // only needs one.
  const widerAmenities = useWiderAmenities({
    overpass: overpassApiFailed ? null : overpassData,
    latitude: locationData?.result?.latitude,
    longitude: locationData?.result?.longitude,
    minPlaces: isMobile ? 1 : 2,
  });

  // When there are fewer than two schools of a type within 1 km, search up to
  // 5 km for the nearest ones. The page doesn't wait for this: the Schools
  // card shows the 1 km results meanwhile and updates when it arrives.
  const needsWidening = overpassData?.needsWidening;
  const wideningNeeded =
    !overpassApiFailed &&
    needsWidening != null &&
    Object.values(needsWidening).some(Boolean);
  const [nearbyResult, setNearbyResult] = useState(null);

  useEffect(() => {
    if (!wideningNeeded) return;
    const { latitude, longitude } = locationData.result;
    let ignore = false;
    OverpassNearbyAPI(latitude, longitude, needsWidening).then(
      (lists) => {
        if (!ignore)
          setNearbyResult({ for: overpassData, status: "done", lists });
      },
      (err) => {
        console.error("Overpass nearby search error: ", err);
        if (!ignore) setNearbyResult({ for: overpassData, status: "failed" });
      },
    );
    return () => {
      ignore = true;
    };
  }, [wideningNeeded, overpassData, needsWidening, locationData]);

  // A result left over from a previous postcode doesn't count.
  const nearby = !wideningNeeded
    ? null
    : nearbyResult?.for === overpassData
      ? {
          status: nearbyResult.status,
          widened: needsWidening,
          ...nearbyResult.lists,
        }
      : { status: "loading", widened: needsWidening };

  const country = locationData?.result?.country;

  const scores = calculateScores(
    {
      currentPrice,
      priceChange: priceChange != null ? parseFloat(priceChange) : null,
      total,
      nearestCityDistance: commuteData?.cities[0]?.distance,
      overpass: overpassApiFailed ? null : overpassData,
      schoolFilter,
    },
    criteria,
  );

  const setWeights = (weights) => setCriteria({ ...criteria, weights });

  const housePricesUnavailable = landRegistryUncoveredCountries.includes(
    country,
  )
    ? unavailableMessages.housePrices.notCovered
    : landRegistryFailed
      ? unavailableMessages.housePrices.failed
      : !currentPrice
        ? unavailableMessages.housePrices.noData
        : null;

  // Too few sampled months loaded counts as a failure; months that loaded but
  // were all empty mean there's no data for the area.
  const crimeUnavailable = crimeUnpublishedBy
    ? unavailableMessages.crime.forceNotPublished(crimeUnpublishedBy)
    : crimeFailed || (crimeMonths && !crimeSummary)
      ? unavailableMessages.crime.failed
      : !crimeSummary || crimeSummary.empty
        ? unavailableMessages.crime.noData
        : null;

  const areaName = areaToUseAsHeader(
    landRegistryStreetName,
    landRegistryLocality,
    landRegistryDistrict,
    postcodeIOLocality,
    postcodeIODistrict,
    postcodeIOCounty,
  );

  // Each step of the loading screen: pending until its call settles, then
  // done or failed. Too few crime months loaded counts as failed, as on the
  // card.
  const loadingSteps = buildLoadingSteps({
    postcode: locationData ? "done" : "pending",
    prices: landRegistryFailed ? "failed" : priceData ? "done" : "pending",
    crime:
      crimeFailed || (crimeMonths && !crimeSummary)
        ? "failed"
        : crimeMonths || crimeUnpublishedBy
          ? "done"
          : "pending",
    amenities: overpassApiFailed
      ? "failed"
      : overpassData
        ? "done"
        : "pending",
  });

  const isLoading =
    !commuteData ||
    loadingSteps.some(({ status }) => status === "running");

  useEffect(() => {
    if (priceData) {
      devLogTable({
        landRegistryLocality,
        landRegistryDistrict,
        postcodeIOLocality,
        postcodeIODistrict,
      });
      devLog(priceData);
      devLog(locationData);
    }
  }, [priceData]);

  return (
    // The loading screen spans the full width, so it skips .main's max
    // width and padding.
    <main
      className={
        isLoading && !notFound && !error
          ? styles.page
          : `${styles.main} ${styles.page}`
      }
    >
      {notFound ? (
        <section className={styles.notFound} aria-labelledby="not-found-title">
          <h1 id="not-found-title" className={styles.notFoundTitle}>
            We couldn't find that postcode
          </h1>
          <p className={styles.notFoundSearched}>
            You searched for <strong>{postcode.toUpperCase()}</strong>
          </p>
          <SearchBar
            defaultQuery={postcode.toUpperCase()}
            autoFocus={!isMobile}
            scrollOnFocus={isMobile}
          />
        </section>
      ) : error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : isLoading ? (
        <LoadingScreen postcode={formatPostcode(postcode)} steps={loadingSteps} />
      ) : (
        <>
          {isMobile ? (
            <div className={styles.titleRow}>
              <Link className={styles.backArrow} to="/" aria-label="New search">
                <ChevronLeft size={22} strokeWidth={2.2} aria-hidden="true" />
              </Link>
              <h1 className={styles.titleMobile}>
                <span className={styles.postcodeMobile}>
                  {formatPostcode(postcode)}
                </span>
                <span className={styles.area} title={areaName}>
                  {areaName}
                </span>
              </h1>
            </div>
          ) : (
            <div className={styles.header}>
              <h1 className={styles.postcode}>{formatPostcode(postcode)}</h1>
              <p className={styles.location}>{areaName}</p>
            </div>
          )}

          <div className={styles.grid}>
            <HousePricesCard
              compact={isMobile}
              className={`${styles.span8} ${styles.hero}`}
              stats={housePriceStats}
              source={`HM Land Registry · ${areaToUseOnHousePriceCard(areaUsed, priceAreaName)}`}
              unavailableMessage={housePricesUnavailable}
            />
            <ScoreCard
              compact={isMobile}
              className={`${styles.span4} ${styles.score}`}
              overallScore={scores.overallScore}
              categories={scores.categories}
              weights={criteria.weights}
              onWeightsChange={setWeights}
            />
            <GettingAroundCard
              compact={isMobile}
              className={styles.span4}
              overpass={overpassData}
              failed={overpassApiFailed}
              airport={commuteData.airport}
            />
            <CommutingCard
              className={styles.span4}
              cities={commuteData.cities}
            />
            <SchoolsCard
              compact={isMobile}
              className={styles.span4}
              schools={overpassData?.schoolData}
              nearby={nearby}
              failed={overpassApiFailed}
              latitude={locationData.result.latitude}
              longitude={locationData.result.longitude}
              filter={schoolFilter}
              onFilterChange={setSchoolFilter}
            />
            <AmenitiesCard
              compact={isMobile}
              className={styles.span6}
              overpass={overpassData}
              wider={widerAmenities}
              failed={overpassApiFailed}
            />
            <CrimeCard
              className={styles.span6}
              average={total}
              mostCommonCategory={crimeSummary?.mostCommonCategory}
              sampled={crimeSummary?.sampled}
              missing={crimeSummary?.missing}
              unpublishedMonth={crimeUnpublishedMonth}
              trend={crimeTrendData}
              unavailableMessage={crimeUnavailable}
            />
          </div>

          {isMobile && (
            <ResultsBottomBar
              overallScore={scores.overallScore}
              weights={criteria.weights}
              onWeightsChange={setWeights}
            />
          )}
        </>
      )}
    </main>
  );
}
