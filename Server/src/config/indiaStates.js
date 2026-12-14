/**
 * India's states and union territories, as offered by the Admin app's State picker
 * (admin/src/data/indiaLocations.json; source: countries-states-cities-database by dr5hn, ODbL-1.0).
 */
export const INDIA_STATES = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal'
]

const byLowerCase = new Map(INDIA_STATES.map((name) => [name.toLowerCase(), name]))

/** The official spelling of a state name typed in any letter case, or undefined. */
export const canonicalState = (value) => byLowerCase.get(value.trim().toLowerCase())
