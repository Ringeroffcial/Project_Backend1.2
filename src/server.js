import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fetch from 'node-fetch';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;
const contactEmail = process.env.CONTACT_EMAIL || 'ringerofficial370@gmail.com';

app.use(express.json());
app.use(cors());

const cache = new Map();

// Basic rate limiter middleware (max 10 requests per IP per minute)
const rateLimitWindowMs = 60 * 1000; // 1 minute
const maxRequestsPerWindow = 10;
const ipRequests = new Map();

function rateLimiter(req, res, next) {
  const ip = req.ip;

  const now = Date.now();
  if (!ipRequests.has(ip)) {
    ipRequests.set(ip, []);
  }
  const timestamps = ipRequests.get(ip);

  // Remove outdated timestamps
  while (timestamps.length && timestamps[0] <= now - rateLimitWindowMs) {
    timestamps.shift();
  }

  if (timestamps.length >= maxRequestsPerWindow) {
    return res.status(429).json({ error: 'Too many requests, please try again later.' });
  }

  timestamps.push(now);
  next();
}

app.use(rateLimiter);

// Hardcoded countries for demo
const countries = [
  "Afghanistan",
  "Albania",
  "Algeria",
  "Andorra",
  "Angola",
  "Antigua and Barbuda",
  "Argentina",
  "Armenia",
  "Australia",
  "Austria",
  "Azerbaijan",
  "Bahamas",
  "Bahrain",
  "Bangladesh",
  "Barbados",
  "Belarus",
  "Belgium",
  "Belize",
  "Benin",
  "Bhutan",
  "Bolivia",
  "Bosnia and Herzegovina",
  "Botswana",
  "Brazil",
  "Brunei",
  "Bulgaria",
  "Burkina Faso",
  "Burundi",
  "Cabo Verde",
  "Cambodia",
  "Cameroon",
  "Canada",
  "Central African Republic",
  "Chad",
  "Chile",
  "China",
  "Colombia",
  "Comoros",
  "Congo (Congo-Brazzaville)",
  "Costa Rica",
  "Croatia",
  "Cuba",
  "Cyprus",
  "Czechia (Czech Republic)",
  "Democratic Republic of the Congo",
  "Denmark",
  "Djibouti",
  "Dominica",
  "Dominican Republic",
  "Ecuador",
  "Egypt",
  "El Salvador",
  "Equatorial Guinea",
  "Eritrea",
  "Estonia",
  "Eswatini (fmr. Swaziland)",
  "Ethiopia",
  "Fiji",
  "Finland",
  "France",
  "Gabon",
  "Gambia",
  "Georgia",
  "Germany",
  "Ghana",
  "Greece",
  "Grenada",
  "Guatemala",
  "Guinea",
  "Guinea-Bissau",
  "Guyana",
  "Haiti",
  "Holy See",
  "Honduras",
  "Hungary",
  "Iceland",
  "India",
  "Indonesia",
  "Iran",
  "Iraq",
  "Ireland",
  "Israel",
  "Italy",
  "Jamaica",
  "Japan",
  "Jordan",
  "Kazakhstan",
  "Kenya",
  "Kiribati",
  "Kuwait",
  "Kyrgyzstan",
  "Laos",
  "Latvia",
  "Lebanon",
  "Lesotho",
  "Liberia",
  "Libya",
  "Liechtenstein",
  "Lithuania",
  "Luxembourg",
  "Madagascar",
  "Malawi",
  "Malaysia",
  "Maldives",
  "Mali",
  "Malta",
  "Marshall Islands",
  "Mauritania",
  "Mauritius",
  "Mexico",
  "Micronesia",
  "Moldova",
  "Monaco",
  "Mongolia",
  "Montenegro",
  "Morocco",
  "Mozambique",
  "Myanmar (formerly Burma)",
  "Namibia",
  "Nauru",
  "Nepal",
  "Netherlands",
  "New Zealand",
  "Nicaragua",
  "Niger",
  "Nigeria",
  "North Korea",
  "North Macedonia",
  "Norway",
  "Oman",
  "Pakistan",
  "Palau",
  "Palestine State",
  "Panama",
  "Papua New Guinea",
  "Paraguay",
  "Peru",
  "Philippines",
  "Poland",
  "Portugal",
  "Qatar",
  "Romania",
  "Russia",
  "Rwanda",
  "Saint Kitts and Nevis",
  "Saint Lucia",
  "Saint Vincent and the Grenadines",
  "Samoa",
  "San Marino",
  "Sao Tome and Principe",
  "Saudi Arabia",
  "Senegal",
  "Serbia",
  "Seychelles",
  "Sierra Leone",
  "Singapore",
  "Slovakia",
  "Slovenia",
  "Solomon Islands",
  "Somalia",
  "South Africa",
  "South Korea",
  "South Sudan",
  "Spain",
  "Sri Lanka",
  "Sudan",
  "Suriname",
  "Sweden",
  "Switzerland",
  "Syria",
  "Tajikistan",
  "Tanzania",
  "Thailand",
  "Timor-Leste",
  "Togo",
  "Tonga",
  "Trinidad and Tobago",
  "Tunisia",
  "Turkey",
  "Turkmenistan",
  "Tuvalu",
  "Uganda",
  "Ukraine",
  "United Arab Emirates",
  "United Kingdom",
  "United States of America",
  "Uruguay",
  "Uzbekistan",
  "Vanuatu",
  "Venezuela",
  "Vietnam",
  "Yemen",
  "Zambia",
  "Zimbabwe"
];

app.get('/countries', (req, res) => {
  res.json(countries);
});

// Helper to validate and sanitize input
function sanitizeInput(input) {
  if (typeof input !== 'string') return null;
  // Remove any characters except letters, spaces, commas, hyphens, apostrophes (basic sanitation)
  return input.trim().replace(/[^a-zA-Z\s,'-]/g, '');
}

async function getCityBoundary(city, country) {
  const url = `https://nominatim.openstreetmap.org/search?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&format=json&polygon_geojson=1&limit=1`;

  const response = await fetch(url, {
    headers: { 'User-Agent': `guardian-sos-api/1.0 (${contactEmail})` }
  });

  if (!response.ok) {
    throw new Error(`Nominatim API error: ${response.statusText}`);
  }

  const data = await response.json();

  if (!data.length || !data[0].geojson) {
    console.log(`No polygon found for ${city}, ${country}`);
    return null;
  }

  const geojson = data[0].geojson;

  console.log(`Geometry type for ${city}:`, geojson.type);

  // Handle Point type by creating a small bounding box polygon around it
  if (geojson.type === "Point") {
    const [lon, lat] = geojson.coordinates;
    const delta = 0.01; // ~1 km box radius, adjust if needed
    const boxPolygon = {
      type: "Polygon",
      coordinates: [[
        [lon - delta, lat - delta],
        [lon + delta, lat - delta],
        [lon + delta, lat + delta],
        [lon - delta, lat + delta],
        [lon - delta, lat - delta]
      ]]
    };
    console.log(`Created bounding box polygon around point for ${city}`);
    return boxPolygon;
  }

  if (geojson.type !== "Polygon" && geojson.type !== "MultiPolygon") {
    console.log(`Unsupported GeoJSON type: ${geojson.type}`);
    return null;
  }

  return geojson;
}

// Helper to extract coordinates for Overpass polygon (handle holes in polygons)
function extractPolygonCoordinates(geojson) {
  let coordsArray;

  if (geojson.type === "Polygon") {
    // Use only the exterior ring (first element)
    coordsArray = [geojson.coordinates[0]];
  } else if (geojson.type === "MultiPolygon") {
    // Use exterior ring of each polygon
    coordsArray = geojson.coordinates.map(polygon => polygon[0]);
  } else {
    throw new Error(`Unsupported GeoJSON type: ${geojson.type}`);
  }

  return coordsArray;
}

async function getStreetsFromPolygon(geojson) {
  if (!geojson || !geojson.coordinates) return [];

  let coordsArray;
  try {
    coordsArray = extractPolygonCoordinates(geojson);
  } catch (err) {
    console.error(err.message);
    return [];
  }

  // Flip coordinates from [lon, lat] to "lat lon" for Overpass
  // Separate polygons with a space as required by Overpass
  const polyCoords = coordsArray
    .map(ring => ring.map(coord => `${coord[1]} ${coord[0]}`).join(' '))
    .join(' ');

  const query = `
[out:json][timeout:25];
(
  way["highway"](poly:"${polyCoords}");
);
out tags;
`;

  console.log('Sending Overpass query...');

  const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain',
      'User-Agent': `guardian-sos-api/1.0 (${contactEmail})`
    },
    body: query
  });

  if (!response.ok) {
    console.error('Overpass API error:', response.status, response.statusText);
    return [];
  }

  const data = await response.json();

  const streetsSet = new Set();

  if (!data.elements) return [];

  data.elements.forEach(el => {
    if (el.tags && el.tags.name) {
      streetsSet.add(el.tags.name);
    }
  });

  return Array.from(streetsSet).slice(0, 200);
}

app.get('/streets', async (req, res) => {
  let { country, city } = req.query;

  country = sanitizeInput(country);
  city = sanitizeInput(city);

  if (!country || !city) {
    return res.status(400).json({ error: 'Please provide valid country and city query parameters.' });
  }

  const cacheKey = `streets:${country.toLowerCase()}:${city.toLowerCase()}`;

  // Check cache
  if (cache.has(cacheKey)) {
    return res.json(cache.get(cacheKey));
  }

  try {
    const geojson = await getCityBoundary(city, country);

    if (!geojson) {
      return res.status(404).json({ message: `Could not find city boundary for ${city}, ${country}` });
    }

    const streets = await getStreetsFromPolygon(geojson);

    if (!streets.length) {
      return res.status(404).json({ message: `No streets found for ${city}, ${country}` });
    }

    const result = { country, city, streets };

    // Cache result for 30 minutes
    cache.set(cacheKey, result);
    setTimeout(() => cache.delete(cacheKey), 30 * 60 * 1000);

    res.json(result);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
