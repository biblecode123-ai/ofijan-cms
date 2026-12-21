// Starting point for the university JSON import (CMS → Universities → Import JSON).
// One object = one /student/universities/{slug} page. Backend contract:
// ofijan-backend docs/UNIVERSITY_JSON_IMPORT.md

export const UNIVERSITY_IMPORT_TEMPLATE = {
  slug: "adama-general-hospital-medical-college",
  name_en: "Adama General Hospital Medical College",
  name_am: "",
  short_name: "AGHMC",
  institution_type: "Public",
  generation: null,
  established_year: null,
  is_published: true,

  city: "Adama",
  region: "Oromia",
  address: "",
  latitude: null,
  longitude: null,
  distance_from_aa_km: null,

  email: "",
  phone: "",
  official_website: "",
  logo: "",
  cover_image: "",

  description: "Write an overview of at least 80 characters in your own words.",
  history: "",
  mission: "",
  vision: "",

  weather_description: "",
  cafe_quality_info: "",
  restroom_condition: "",
  utilities_status: "",
  cost_of_living_index: "Medium",
  general_notes: "",

  campuses: [
    {
      name: "Main Campus",
      city: "Adama",
      address: "",
      description: "",
      facilities: "",
      map_url: "",
    },
  ],

  travel_route: {
    primary_transport: "Bus",
    aa_departure_terminal: "",
    major_transit_cities: ["Bishoftu", "Mojo"],
    estimated_duration: "",
    estimated_cost: null,
    travel_tips: "",
  },

  social_media: [{ platform: "Telegram", url: "https://t.me/example" }],

  programs: [
    {
      name: "Doctor of Medicine",
      college: "School of Medicine",
      degree_level: "Bachelor",
      duration_years: 6,
      study_modes: ["Regular"],
      campus: "Main Campus",
      description: "",
      admission_requirements: "",
      is_active: true,
    },
    {
      name: "Nursing",
      college: "School of Nursing",
      degree_level: "Bachelor",
      duration_years: 4,
      study_modes: ["Regular", "Extension"],
      campus: "Main Campus",
    },
  ],
};

export const IMPORT_RULES: string[] = [
  "A university is matched by id, then slug, then name_en. If none match, it is created (name_en is required).",
  "Only the keys you include are changed. Leave \"programs\" out to keep the current programs; \"programs\": [] removes them all. The same goes for campuses, travel_route and social_media.",
  "Campuses are matched by name and programs by name + degree level, so importing again updates them in place.",
  "You can import one object, a list [ {...}, {...} ], or { \"universities\": [ ... ] }.",
  "If any university in the file has an error, nothing is saved.",
  "degree_level: Certificate, Diploma, Bachelor, Master, PhD or Specialty (BSc, MSc, MD and similar are accepted too).",
  "study_modes: Regular, Extension, Weekend, Summer, Distance, Online. A program's campus must be one of the campus names.",
  "social_media platform: Telegram, Facebook, TikTok, YouTube or X. travel_route.primary_transport: Bus, Flight or Both.",
  "logo and cover_image accept image URLs in JSON. During a single-university import, you can also attach local logo, cover and up to 10 gallery image files; the CMS uploads them after the university record is saved. For batch imports, use publicly accessible image URLs in logo and cover_image.",
];
