export async function getPostcodeData(postcode) {
    const postcodeRes = await fetch(`https://api.postcodes.io/postcodes/${postcode}`);
    const postcodeData = await postcodeRes.json();

    // postcodes.io answers 404 for both "Invalid postcode" and "Postcode not found".
    if (postcodeData.status === 404) {
      throw Object.assign(
        new Error("Postcode not found. Please check and try again."),
        { notFound: true },
      );
    }

    if (postcodeData.status !== 200) {
      throw new Error("Postcode not found. Please check and try again.");
    }

    return postcodeData
}

export async function getPostcodeSuggestions(query, { signal } = {}) {
    const res = await fetch(
      `https://api.postcodes.io/postcodes/${encodeURIComponent(query)}/autocomplete`,
      { signal },
    );
    const data = await res.json();
    return data.result ?? [];
}