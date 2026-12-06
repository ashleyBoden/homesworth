import { useLocation } from "react-router-dom";
import styles from "./Results.module.css";
import { useEffect, useMemo, useState } from "react";
import { calculateScores } from "../utils/scoring";
import { OverpassAPI } from "../api/OverpassAPI";
import { findNearestAirport, findNearestCities } from "../utils/distance";
import { getLast5Years, housePriceData } from "../utils/prices";
import { formatPostcode } from "../utils/formatting";
import { crimeTrend, processCrimeData } from "../utils/crime";
import {
  landRegistryUncoveredCountries,
  unavailableMessages,
} from "../constants/dataCoverage";
import { getPostcodeData } from "../api/postcodeAPI";
import { getCrimeMonths } from "../api/crimeAPI";
import { getLandRegistryData } from "../api/landRegistry";
import HousePricesCard from "../components/results/HousePricesCard";
import ScoreCard from "../components/results/ScoreCard";
import GettingAroundCard from "../components/results/GettingAroundCard";
import CommutingCard from "../components/results/CommutingCard";
import SchoolsCard from "../components/results/SchoolsCard";
import AmenitiesCard from "../components/results/AmenitiesCard";
import CrimeCard from "../components/results/CrimeCard";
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
  const [locationData, setLocationData] = useState(null);
  const [error, setError] = useState(null);
  const [postcodeIOLocality, setPostcodeIOLocality] = useState(null);
  const [postcodeIODistrict, setPostcodeIODistrict] = useState(null);
  const [postcodeIOCounty, setPostcodeIOCounty] = useState(null);

  const [priceData, setPriceData] = useState(null);
  const [landRegistryLocality, setLandRegistryLocality] = useState(null);
  const [landRegistryDistrict, setLandRegistryDistrict] = useState(null);
  const [landRegistryStreetName, setLandRegistryStreetName] = useState(null);
  const [areaUsed, setAreaUsed] = useState(null);
  // Memoised so changing the weights doesn't hand the charts new data and
  // restart their line animations.
  const housePriceStats = useMemo(
    () => (priceData ? housePriceData(priceData) : null),
    [priceData],
  );
  const { currentPrice, priceChange } = housePriceStats || {};

  // [{ month, crimes }] for the last 12 published months, oldest first.
  const [crimeMonths, setCrimeMonths] = useState(null);
  const latestCrimeMonth = crimeMonths?.at(-1);
  const crimeStats = latestCrimeMonth
    ? processCrimeData(latestCrimeMonth.crimes)
    : null;
  const { total, mostCommonCategory } = crimeStats || {};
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

        // Each source settles independently so one failure only affects its own card.
        const [crimeResult, landRegistryResult] = await Promise.allSettled([
          getCrimeMonths(latitude, longitude),
          landRegistryCovered
            ? getLandRegistryData(
                formatPostcode(postcode),
                postcodeData?.result?.admin_ward.toUpperCase(),
                postcodeData?.result?.admin_district.toUpperCase(),
                years,
              )
            : Promise.resolve(null),
        ]);

        try {
          const overpassJson = await OverpassAPI(latitude, longitude);
          setOverpassData(overpassJson);
          setOverpassApiFailed(false);
        } catch (err) {
          console.error("Overpass API error: ", err);
          setOverpassApiFailed(true);
        }

        if (landRegistryResult.status === "fulfilled") {
          const landRegistryData = landRegistryResult.value;
          setPriceData(landRegistryData?.data ?? []);
          setLandRegistryLocality(landRegistryData?.locality);
          setLandRegistryDistrict(landRegistryData?.district);
          setLandRegistryStreetName(landRegistryData?.streetName);
          setAreaUsed(landRegistryData?.areaUsed);
        } else {
          console.error("Land Registry error: ", landRegistryResult.reason);
          setLandRegistryFailed(true);
        }

        if (crimeResult.status === "fulfilled") {
          setCrimeMonths(crimeResult.value);
        } else {
          console.error("Crime API error: ", crimeResult.reason);
          setCrimeFailed(true);
        }
        setCommuteData({
          cities: findNearestCities(latitude, longitude, 3),
          airport: findNearestAirport(latitude, longitude),
        });
      } catch (err) {
        console.error("fetchAll error: ", err);
        setError(err.message);
      }
    };

    fetchAll();
  }, [postcode]);

  const country = locationData?.result?.country;

  const scores = calculateScores(
    {
      currentPrice,
      priceChange: priceChange != null ? parseFloat(priceChange) : null,
      total,
      nearestCityDistance: commuteData?.cities[0]?.distance,
      overpass: overpassApiFailed ? null : overpassData,
    },
    criteria,
  );

  const housePricesUnavailable = landRegistryUncoveredCountries.includes(
    country,
  )
    ? unavailableMessages.housePrices.notCovered
    : landRegistryFailed
      ? unavailableMessages.housePrices.failed
      : !currentPrice
        ? unavailableMessages.housePrices.noData
        : null;

  const crimeUnavailable = crimeFailed
    ? unavailableMessages.crime.failed
    : total == null
      ? unavailableMessages.crime.noData
      : null;

  const isLoading =
    !locationData ||
    (!crimeMonths && !crimeFailed) ||
    (!priceData && !landRegistryFailed) ||
    !commuteData ||
    (!overpassData && !overpassApiFailed);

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
    <main className={`${styles.main} ${styles.page}`}>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : isLoading ? (
        <div className={styles.loadingContainer} role="status">
          <div className={styles.spinner} aria-hidden="true"></div>
          <p className={styles.loadingText}>Scoring your postcode...</p>
        </div>
      ) : (
        <>
          <div className={styles.header}>
            <h1 className={styles.postcode}>{formatPostcode(postcode)}</h1>
            <p className={styles.location}>
              {areaToUseAsHeader(
                landRegistryStreetName,
                landRegistryLocality,
                landRegistryDistrict,
                postcodeIOLocality,
                postcodeIODistrict,
                postcodeIOCounty,
              )}
            </p>
          </div>

          <div className={styles.grid}>
            <HousePricesCard
              className={`${styles.span8} ${styles.hero}`}
              stats={housePriceStats}
              source={`HM Land Registry · ${areaToUseOnHousePriceCard(areaUsed, landRegistryLocality, landRegistryDistrict, postcodeIODistrict)}`}
              unavailableMessage={housePricesUnavailable}
            />
            <ScoreCard
              className={`${styles.span4} ${styles.score}`}
              overallScore={scores.overallScore}
              categories={scores.categories}
              weights={criteria.weights}
              onWeightsChange={(weights) =>
                setCriteria({ ...criteria, weights })
              }
            />
            <GettingAroundCard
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
              className={styles.span4}
              schools={overpassData?.schoolData}
              failed={overpassApiFailed}
            />
            <AmenitiesCard
              className={styles.span6}
              overpass={overpassData}
              failed={overpassApiFailed}
            />
            <CrimeCard
              className={styles.span6}
              total={total}
              month={latestCrimeMonth?.month}
              mostCommonCategory={mostCommonCategory}
              trend={crimeTrendData}
              unavailableMessage={crimeUnavailable}
            />
          </div>
        </>
      )}
    </main>
  );
}
