import { Link, useLocation } from "react-router-dom";
import styles from "./Results.module.css";
import { useEffect, useState } from "react";
import { calculateScores } from "../utils/scoring";
import { OverpassAPI } from "../api/OverpassAPI";
import {
  School,
  Dumbbell,
  ShoppingCart,
  ChevronsDown,
  ChevronsUp,
} from "lucide-react";
import {
  findNearestCity,
  findNearestAmenity,
  convertKmToMetres,
} from "../utils/distance";
import {
  getPriceSummary,
  getLast5Years,
  housePriceData,
} from "../utils/prices";
import {
  formatCategory,
  formatMonth,
  formatPostcode,
} from "../utils/formatting";
import { processCrimeData } from "../utils/crime";
import { maxDeprivationRank } from "../constants/maxDeprivationRank";
import {
  landRegistryUncoveredCountries,
  deprivationCoveredCountry,
  unavailableMessages,
} from "../constants/dataCoverage";
import { getPostcodeData } from "../api/postcodeAPI";
import { getCrimeData } from "../api/crimeAPI";
import { getLandRegistryData } from "../api/landRegistry";
import DetailCard from "../components/DetailCard";
import { deprivationDescription } from "../constants/deprivationDescription";
import TrendData from "../components/TrendData";
import AmenityCard from "../components/AmenityCard";
import AmenityRow from "../components/AmenityRow";
import OverallScoreCircle from "../components/OverallScoreCircle";
import {
  areaToUseOnHousePriceCard,
  areaToUseAsHeader,
  devLog,
  devLogTable,
} from "../utils/miscFunctions";

const years = getLast5Years();

export default function Results({ criteria }) {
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
  const housePriceStats = priceData ? housePriceData(priceData) : null;
  const {
    currentPrice,
    priceChange,
    vsUKAverage,
    vsUKAverageFormatted,
    mostCommonType,
    priceChartData,
  } = housePriceStats || {};

  const [crimeData, setCrimeData] = useState(null);
  const crimeStats = crimeData ? processCrimeData(crimeData) : null;
  const { total, mostCommonCategory } = crimeStats || {}; //Crime data

  const [commuteData, setCommuteData] = useState(null);
  const [showPriceTrend, setShowPriceTrend] = useState(false);
  const [animate, setAnimate] = useState(false);
  const [showMoreInfo, setShowMoreInfo] = useState(false);
  const [openCard, setOpenCard] = useState(null);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [overpassData, setOverpassData] = useState(null);
  const [overpassApiFailed, setOverpassApiFailed] = useState(false);
  const [crimeFailed, setCrimeFailed] = useState(false);
  const [landRegistryFailed, setLandRegistryFailed] = useState(false);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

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
        const nearestCity = findNearestCity(latitude, longitude);
        const country = postcodeData?.result?.country;
        const landRegistryCovered =
          !landRegistryUncoveredCountries.includes(country);

        // Each source settles independently so one failure only affects its own card.
        const [crimeResult, landRegistryResult] = await Promise.allSettled([
          getCrimeData(latitude, longitude),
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
          setCrimeData(crimeResult.value);
        } else {
          console.error("Crime API error: ", crimeResult.reason);
          setCrimeFailed(true);
        }
        setCommuteData({
          nearestCity: nearestCity.name,
          nearestCityDistance: nearestCity.distance,
        });
      } catch (err) {
        console.error("fetchAll error: ", err);
        setError(err.message);
      }
    };

    fetchAll();
  }, [postcode]);

  const rank = locationData?.result.index_of_multiple_deprivation;

  const closestTrainStation = findNearestAmenity(overpassData?.trainData);

  const country = locationData?.result?.country;

  const scores = calculateScores(
    {
      currentPrice,
      priceChange: priceChange != null ? parseFloat(priceChange) : null,
      total,
      nearestCityDistance: commuteData?.nearestCityDistance,
      deprivationRank: rank,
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

  const deprivationUnavailable = rank
    ? null
    : country !== deprivationCoveredCountry
      ? unavailableMessages.deprivation.notCovered
      : unavailableMessages.deprivation.noData;

  const isLoading =
    !locationData ||
    (!crimeData && !crimeFailed) ||
    (!priceData && !landRegistryFailed) ||
    !commuteData ||
    (!overpassData && !overpassApiFailed);

  useEffect(() => {
    if (!isLoading) {
      setTimeout(() => setAnimate(true), 100);
    }
  }, [isLoading]);

  const countOfAmenities = [
    {
      name: "Supermarkets",
      data: overpassData?.supermarketData,
      count: overpassData?.supermarketData.length,
      nearest: findNearestAmenity(overpassData?.supermarketData),
      icon: (
        <ShoppingCart
          stroke="#0D9488"
          strokeWidth="2"
          size={isMobile ? "24" : "48"}
          className={styles.amenityIcon}
        />
      ),
    },
    {
      name: "Gyms",
      data: overpassData?.gymData,
      count: overpassData?.gymData.length,
      nearest: findNearestAmenity(overpassData?.gymData),
      icon: (
        <Dumbbell
          stroke="#0D9488"
          strokeWidth="2"
          size={isMobile ? "24" : "48"}
          className={styles.amenityIcon}
        />
      ),
    },
    {
      name: "Schools",
      data: overpassData?.schoolData,
      count: overpassData?.schoolData.length,
      nearest: findNearestAmenity(overpassData?.schoolData),
      icon: (
        <School
          stroke="#0D9488"
          strokeWidth="2"
          size={isMobile ? "24" : "48"}
          className={styles.amenityIcon}
        />
      ),
    },
  ];

  const sortedAmenities = countOfAmenities.sort((a, b) => b.count - a.count);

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

  devLog(`Nearest city: ${commuteData?.nearestCity}`);
  devLog(
    `Distance to nearest city (no function): ${commuteData?.nearestCityDistance}`,
  );
  devLog(
    `Distance to nearest city (inc function): ${convertKmToMetres(commuteData?.nearestCityDistance, false)}`,
  );
  devLog("------------------------------");
  devLog("------------------------------");

  return (
    <main className={styles.main}>
      {error && <p className={styles.error}>{error}</p>}

      {isLoading ? (
        <div className={styles.loadingContainer}>
          <div className={styles.spinner}></div>
          <p className={styles.loadingText}>Scoring your postcode...</p>
        </div>
      ) : (
        <>
          <Link className={styles.back} to="/">
            New search
          </Link>
          <div className={styles.header}>
            <div className={styles.headerLeft}>
              <p className={styles.postcode}>{formatPostcode(postcode)}</p>
              <p className={styles.location}>
                {locationData
                  ? areaToUseAsHeader(
                      landRegistryStreetName,
                      landRegistryLocality,
                      landRegistryDistrict,
                      postcodeIOLocality,
                      postcodeIODistrict,
                      postcodeIOCounty,
                    )
                  : "Loading..."}
              </p>
            </div>

            <div className={styles.headerRight}>
              <OverallScoreCircle
                animate={animate}
                overallScore={scores?.overallScore}
              />
              <p className={styles.scoreName}>HOMESWORTH SCORE</p>
              {scores.missingCategories.length > 0 && (
                <p className={styles.scoreCoverage}>
                  Based on {scores.scoredCount} of {scores.totalCount}{" "}
                  categories · {scores.missingCategories.join(", ")}{" "}
                  unavailable
                </p>
              )}
            </div>
          </div>

          {!isMobile ? (
            <div className={styles.smallCardsContainer}>
              {sortedAmenities.map((amenity) => (
                <AmenityCard
                  key={amenity?.name}
                  cardName={amenity?.name}
                  count={amenity?.count}
                  icon={amenity?.icon}
                  nearest={amenity?.nearest}
                  failed={overpassApiFailed}
                />
              ))}
            </div>
          ) : (
            <div
              className={styles.mobileAmenitiesContainer}
              onClick={() =>
                setOpenCard(openCard === "amenities" ? null : "amenities")
              }
            >
              <div className={styles.cardHeader}>
                <p className={styles.cardTitle}>Nearby Amenities</p>
                <div className={styles.chevronsWrapper}>
                  {openCard === "amenities" ? (
                    <ChevronsUp stroke="#0D9488" strokeWidth="2" size="24" />
                  ) : (
                    <ChevronsDown stroke="#0D9488" strokeWidth="2" size="24" />
                  )}
                </div>
              </div>
              {openCard === "amenities" &&
                sortedAmenities.map((amenity) => (
                  <AmenityRow
                    key={amenity?.name}
                    rowName={amenity?.name}
                    count={amenity?.count}
                    nearest={amenity?.nearest}
                    failed={overpassApiFailed}
                  />
                ))}
            </div>
          )}

          <DetailCard
            cardTitle="House prices"
            cardSource={`HM Land Registry · ${areaToUseOnHousePriceCard(areaUsed, landRegistryLocality, landRegistryDistrict, postcodeIODistrict)}`}
            stats={[
              {
                label: "Median sold price",
                value: currentPrice
                  ? `£${currentPrice.toLocaleString()}`
                  : "No data",
              },
              {
                label: "vs UK Median",
                value: vsUKAverageFormatted ?? "No data",
              },
              {
                label: "Most common type",
                value: mostCommonType ?? "No data",
              },
            ]}
            score={scores.housePricesScore}
            unavailableMessage={housePricesUnavailable}
            isMobile={isMobile}
            animate={animate}
            isOpen={openCard === "housePrices"}
            toggleOpen={() =>
              setOpenCard(openCard === "housePrices" ? null : "housePrices")
            }
            summary={
              vsUKAverage != null
                ? getPriceSummary(vsUKAverage, parseFloat(priceChange))
                : ""
            }
            addStatsBorder={true}
          >
            <button
              className={styles.trendToggle}
              onClick={() => setShowPriceTrend(!showPriceTrend)}
            >
              Trend {showPriceTrend ? "▲" : "▼"}
            </button>

            {showPriceTrend && (
              <TrendData
                data={priceChartData}
                datakeyLine="price"
                tooltipText={(value) => [
                  `£${value.toLocaleString()}`,
                  "Median price",
                ]}
              />
            )}
          </DetailCard>

          <DetailCard
            cardTitle="Crime rate"
            cardSource={`Police UK · ${formatMonth(crimeData?.[0]?.month)}`}
            stats={[
              { label: "Total crime for the month", value: total },
              {
                label: "Data period",
                value: formatMonth(crimeData?.[0]?.month),
              },
              {
                label: "Most common",
                value: mostCommonCategory
                  ? formatCategory(mostCommonCategory)
                  : "No data",
              },
            ]}
            score={scores.crimeScore}
            unavailableMessage={crimeUnavailable}
            isMobile={isMobile}
            animate={animate}
            isOpen={openCard === "crime"}
            toggleOpen={() =>
              setOpenCard(openCard === "crime" ? null : "crime")
            }
          />

          <DetailCard
            cardTitle="Commute time"
            cardSource="OpenStreetMap · Nearby transport"
            stats={[
              {
                label: "Nearest city",
                value: `${commuteData?.nearestCity} · ${convertKmToMetres(commuteData.nearestCityDistance, true)}`,
              },
              {
                label: "Tram access",
                value: overpassApiFailed
                  ? "Couldn't load tram stops"
                  : overpassData?.tramData.length > 0
                    ? "Yes"
                    : "No",
              },
              {
                label: "Closest Train Station",
                value: overpassApiFailed
                  ? "Couldn't load train stations"
                  : overpassData?.trainData.length === 0
                    ? "No train stations found within 3km"
                    : `${closestTrainStation.name} · ${convertKmToMetres(closestTrainStation.distance, true)}`,
              },
            ]}
            score={scores.commuteScore}
            isMobile={isMobile}
            animate={animate}
            isOpen={openCard === "commute"}
            toggleOpen={() =>
              setOpenCard(openCard === "commute" ? null : "commute")
            }
          />

          <DetailCard
            cardTitle="Deprivation index"
            cardSource="ONS · IMD 2019"
            stats={[
              {
                label: "IMD decile",
                value: rank ? Math.ceil((rank / maxDeprivationRank) * 10) : "-",
              },
              {
                label: "National rank",
                value: rank
                  ? `${rank} out of ${maxDeprivationRank.toLocaleString()}`
                  : "-",
              },
              {
                label: "Parliamentary constituency",
                value: locationData
                  ? locationData.result.parliamentary_constituency_2024
                  : "-",
              },
            ]}
            score={scores.deprivationScore}
            unavailableMessage={deprivationUnavailable}
            isMobile={isMobile}
            animate={animate}
            isOpen={openCard === "deprivation"}
            toggleOpen={() =>
              setOpenCard(openCard === "deprivation" ? null : "deprivation")
            }
          >
            <button
              className={styles.moreInfoButton}
              onClick={() => setShowMoreInfo(!showMoreInfo)}
            >
              What is the Deprivation Index?
            </button>

            {showMoreInfo && (
              <div className={styles.moreInfoOverlay}>
                <div className={styles.moreInfoContent}>
                  <p>{deprivationDescription}</p>
                  <button
                    className={styles.closeButton}
                    onClick={() => setShowMoreInfo(false)}
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </DetailCard>
        </>
      )}
    </main>
  );
}
