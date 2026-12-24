type Location = [latitude: number, longitude: number];

/**
 * Where each start port is, named exactly as in Port time zones and grouped by
 * land: ports in one group can be reached from each other without crossing the
 * sea. A port missing here shows "Air or ground not known" in the planner.
 */
const PORTS: Record<string, Record<string, Location>> = {
  northAmerica: {
    "Baltimore, Maryland": [39.27, -76.58],
    "Boston, Massachusetts": [42.34, -71.03],
    "Brooklyn (New York), NY": [40.68, -74.01],
    "Cape Liberty (Bayonne), New Jersey": [40.67, -74.07],
    "Fort Lauderdale, Florida": [26.09, -80.12],
    "Galveston, TX": [29.31, -94.79],
    "Galveston, Texas": [29.31, -94.79],
    "Jacksonville, Florida": [30.41, -81.57],
    "Long Beach, California": [33.75, -118.19],
    "Los Angeles, California": [33.74, -118.28],
    "Miami, Florida": [25.78, -80.18],
    "Mobile, Alabama": [30.69, -88.04],
    "Montreal, Quebec": [45.5, -73.55],
    "Montreal, Quebec, Canada": [45.5, -73.55],
    "New Orleans, Louisiana": [29.94, -90.06],
    "New York, New York": [40.77, -74.0],
    "Norfolk, Virginia": [36.84, -76.29],
    "Philadelphia, Pennsylvania": [39.89, -75.14],
    "Port Canaveral, FL": [28.41, -80.61],
    "Port Canaveral, Florida": [28.41, -80.61],
    "Quebec City, Canada": [46.82, -71.2],
    "Quebec City, Quebec": [46.82, -71.2],
    "San Diego, California": [32.72, -117.17],
    "San Francisco, California": [37.81, -122.4],
    "Seattle, WA": [47.61, -122.35],
    "Seattle, Washington": [47.61, -122.35],
    "Seward (Anchorage), Alaska": [60.12, -149.43],
    "Seward, Alaska": [60.12, -149.43],
    "Tampa, Florida": [27.95, -82.45],
    "Vancouver, British Columbia": [49.29, -123.11],
    "Whittier, Alaska": [60.78, -148.68],
  },
  // No road leads to Juneau.
  juneau: { "Juneau, Alaska": [58.3, -134.41] },
  hawaii: { "Honolulu, Hawaii": [21.31, -157.87] },
  panama: { "Colón, Panama": [9.36, -79.9], "Panama City, Panama": [8.95, -79.55] },
  southAmerica: {
    "Buenos Aires, Argentina": [-34.58, -58.37],
    "Callao (Lima), Peru": [-12.05, -77.15],
    "Callao, Peru": [-12.05, -77.15],
    "Paranaguá, Brazil": [-25.5, -48.51],
    "Rio de Janeiro, Brazil": [-22.9, -43.18],
    "San Antonio, Chile": [-33.59, -71.62],
    "Santos (São Paulo), Brazil": [-23.95, -46.31],
    "Santos, Brazil": [-23.95, -46.31],
    "Valparaíso, Chile": [-33.04, -71.63],
  },
  // On an island, across the Strait of Magellan.
  tierraDelFuego: { "Ushuaia, Argentina": [-54.81, -68.3] },
  puertoRico: { "Ponce, Puerto Rico": [17.97, -66.62], "San Juan, Puerto Rico": [18.46, -66.11] },
  hispaniola: { "La Romana, Dominican Republic": [18.42, -68.96] },
  barbados: { "Bridgetown, Barbados": [13.11, -59.63] },
  martinique: { "Fort-de-France, Martinique": [14.6, -61.07] },
  guadeloupe: { "Pointe-a-Pitre, Guadeloupe": [16.23, -61.54], "Pointe-à-Pitre, Guadeloupe": [16.23, -61.54] },
  europe: {
    "Amsterdam, Netherlands": [52.38, 4.91],
    "Antalya, Turkey": [36.83, 30.61],
    "Barcelona, Spain": [41.36, 2.18],
    "Bari, Italy": [41.13, 16.86],
    "Bremerhaven, Germany": [53.56, 8.56],
    "Civitavecchia (Rome), Italy": [42.09, 11.79],
    "Copenhagen, Denmark": [55.7, 12.6],
    "Dubrovnik, Croatia": [42.66, 18.08],
    "Genoa, Italy": [44.41, 8.92],
    "Hamburg, Germany": [53.54, 9.98],
    "Helsinki, Finland": [60.16, 24.95],
    "Istanbul, Turkey": [41.03, 28.98],
    "Kiel, Germany": [54.32, 10.14],
    "La Spezia, Italy": [44.1, 9.83],
    "Le Havre, France": [49.48, 0.11],
    "Leixões (Porto), Portugal": [41.18, -8.7],
    "Lisbon, Portugal": [38.71, -9.12],
    "Marseille, France": [43.34, 5.34],
    "Monte Carlo, Monaco": [43.73, 7.42],
    "Málaga, Spain": [36.71, -4.41],
    "Naples, Italy": [40.84, 14.26],
    "Nice, France": [43.69, 7.28],
    "Oslo, Norway": [59.9, 10.74],
    "Piraeus (Athens), Greece": [37.94, 23.63],
    "Piraeus, Greece": [37.94, 23.63],
    "Porto (Leixões), Portugal": [41.18, -8.7],
    "Ravenna, Italy": [44.49, 12.28],
    "Rotterdam, Netherlands": [51.9, 4.49],
    "Savona, Italy": [44.31, 8.49],
    "Stockholm, Sweden": [59.32, 18.1],
    "Taranto, Italy": [40.48, 17.22],
    "Tarragona, Spain": [41.1, 1.24],
    "Trieste, Italy": [45.65, 13.76],
    "Tromso, Norway": [69.65, 18.96],
    "Valencia, Spain": [39.45, -0.32],
    "Venice (Fusina), Italy": [45.42, 12.26],
    "Venice (Marghera), Italy": [45.45, 12.25],
    "Vigo, Spain": [42.24, -8.73],
    "Warnemünde (Berlin), Germany": [54.18, 12.09],
    "Warnemünde, Germany": [54.18, 12.09],
    "Zeebrugge (Bruges), Belgium": [51.33, 3.2],
  },
  greatBritain: {
    "Dover, England": [51.12, 1.31],
    "Greenock (Glasgow), Scotland": [55.95, -4.76],
    "Portsmouth, England": [50.81, -1.09],
    "Southampton, England": [50.9, -1.41],
    "Southampton, UK": [50.9, -1.41],
  },
  iceland: { "Reykjavik, Iceland": [64.15, -21.94] },
  corfu: { "Corfu, Greece": [39.63, 19.91] },
  crete: { "Heraklion, Greece": [35.34, 25.14] },
  cyprus: { "Limassol, Cyprus": [34.65, 33.02] },
  malta: { "Valletta, Malta": [35.89, 14.51] },
  sicily: { "Palermo, Sicily": [38.13, 13.37] },
  mallorca: { "Palma de Mallorca, Spain": [39.55, 2.63] },
  granCanaria: { "Las Palmas de Gran Canaria, Spain": [28.14, -15.42], "Las Palmas, Gran Canaria, Spain": [28.14, -15.42] },
  tenerife: { "Santa Cruz de Tenerife, Spain": [28.47, -16.24] },
  africa: { "Cape Town, South Africa": [-33.91, 18.43], "Durban, South Africa": [-29.87, 31.03] },
  mauritius: { "Port Louis, Mauritius": [-20.16, 57.5] },
  seychelles: { "Victoria, Mahé, Seychelles": [-4.62, 55.46] },
  asia: {
    "Doha, Qatar": [25.29, 51.55],
    "Dubai, UAE": [25.27, 55.28],
    "Dubai, United Arab Emirates": [25.27, 55.28],
    "Hong Kong": [22.31, 114.21],
    "Hong Kong, China": [22.31, 114.21],
    "Laem Chabang (Bangkok), Thailand": [13.08, 100.89],
    "Mumbai, India": [18.94, 72.84],
    "Shanghai, China": [31.25, 121.49],
    // Singapore has road and rail bridges to the mainland.
    Singapore: [1.27, 103.86],
    "Singapore, Singapore": [1.27, 103.86],
    "Tianjin (Beijing), China": [38.98, 117.79],
  },
  // The land border with the North is closed.
  southKorea: {
    "Busan, South Korea": [35.1, 129.04],
    "Incheon (Seoul), South Korea": [37.45, 126.6],
    "Incheon, South Korea": [37.45, 126.6],
  },
  // Honshu and Kyushu are joined by tunnel and bridge.
  japan: {
    "Fukuoka (Hakata), Japan": [33.6, 130.4],
    "Kanazawa, Japan": [36.61, 136.61],
    "Kobe, Japan": [34.68, 135.2],
    "Sasebo, Japan": [33.16, 129.72],
    "Tokyo, Japan": [35.62, 139.77],
    "Yokohama (Tokyo), Japan": [35.45, 139.65],
    "Yokohama, Japan": [35.45, 139.65],
  },
  okinawa: { "Naha, Okinawa": [26.22, 127.67], "Naha, Okinawa, Japan": [26.22, 127.67] },
  taiwan: {
    "Kaohsiung, Taiwan": [22.62, 120.28],
    "Keelung (Taipei), Taiwan": [25.13, 121.74],
    "Keelung, Taiwan": [25.13, 121.74],
  },
  luzon: { "Manila, Philippines": [14.58, 120.97] },
  bali: { "Benoa (Bali), Indonesia": [-8.75, 115.21], "Benoa, Bali, Indonesia": [-8.75, 115.21] },
  australia: {
    "Brisbane, Australia": [-27.38, 153.17],
    "Fremantle (Perth), Australia": [-32.05, 115.74],
    "Fremantle, Australia": [-32.05, 115.74],
    "Melbourne, Australia": [-37.84, 144.93],
    "Sydney, Australia": [-33.86, 151.21],
  },
  newZealandNorth: { "Auckland, New Zealand": [-36.84, 174.77] },
  fiji: { "Lautoka, Fiji": [-17.6, 177.44] },
  tahiti: { "Papeete, Tahiti": [-17.54, -149.57] },
};

const LOCATIONS = new Map(
  Object.entries(PORTS).flatMap(([land, ports]) => Object.entries(ports).map(([port, location]) => [port, { land, location }] as const)),
);

/** Farther than this in a straight line, a trainer flies. */
export const AIR_MILES = 200;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Straight-line distance in miles (haversine). */
function milesBetween([lat1, lng1]: Location, [lat2, lng2]: Location) {
  const a =
    Math.sin(radians(lat2 - lat1) / 2) ** 2 +
    Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(radians(lng2 - lng1) / 2) ** 2;
  return 2 * 3959 * Math.asin(Math.sqrt(a));
}

/** How to get from one port to another: by air across the sea or beyond AIR_MILES. Null when a location is not known. */
export function routeBetween(from: string, to: string): { air: boolean; miles: number } | null {
  const start = LOCATIONS.get(from);
  const end = LOCATIONS.get(to);
  if (!start || !end) return null;
  const miles = milesBetween(start.location, end.location);
  return { air: start.land !== end.land || miles > AIR_MILES, miles };
}
