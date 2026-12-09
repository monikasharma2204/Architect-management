import { getProjectImages } from '../utils/images.js'

// Architect of the projects carried over from the company profile.
export const PROJECT_ARCHITECT = 'Sanjay Kothari (Kaleido Studios)'

export const PROJECT_CATEGORIES = ['Residential', 'Restaurants', 'Showrooms']

// Order matters on the Our Work page: the grid's largest slots (1st, 4th, 5th, 7th, 9th)
// should hold projects whose cover photos are large and sharp (1400px wide or more).
const projectList = [
  {
    id: 'the-meraaki-kitchen',
    architect: PROJECT_ARCHITECT,
    name: 'The Meraaki Kitchen',
    category: 'Restaurants',
    type: 'Restaurant',
    tagline: 'Feeling of Different Architectural Spaces',
    location: 'Civil Lines',
    scope: 'Civil work with Interior & Landscape',
    year: '2016',
    featured: true,
    cover: 'w3840.jpg',
  },
  {
    id: 'vijay-lodha-house',
    architect: PROJECT_ARCHITECT,
    name: 'Vijay Lodha House',
    category: 'Residential',
    type: 'Residence Interior Execution',
    tagline: 'A House for a Jeweller with Modern Architecture',
    location: 'Tilak Nagar',
    scope: 'Civil work with Interiors & Landscape',
    year: '2012–14',
    featured: true,
  },
  {
    id: 'pc-totuka-and-sons',
    architect: PROJECT_ARCHITECT,
    name: 'P C Totuka and Son’s',
    category: 'Showrooms',
    type: 'Showroom Interior Execution',
    tagline: 'A Shining Jewellery Store',
    location: 'C-Scheme',
    scope: 'Interiors',
    year: '2014',
    featured: true,
  },
  {
    id: 'nidhi-thilia-residence',
    name: 'Nidhi Thilia Residence',
    category: 'Residential',
    type: 'Residence Interior Execution',
    scope: 'Interiors',
  },
  {
    id: 'the-tapri',
    architect: PROJECT_ARCHITECT,
    cover: 'a1c44407d628f68b4d87d71466a5bf86.avif',
    name: 'The Tapri',
    category: 'Restaurants',
    type: 'Restaurant Interior Execution',
    tagline: 'Smells Good Feels Good',
    location: 'C-Scheme',
    scope: 'Interiors',
    year: '2015',
  },
  {
    id: 'rajat-agarwal-house',
    architect: PROJECT_ARCHITECT,
    name: 'Rajat Agarwal House',
    category: 'Residential',
    type: 'Residence Interior Execution',
    tagline: 'The Weekend House',
    location: 'NRI Colony',
    scope: 'Interior',
    year: '2013',
  },
  {
    id: 'puneet-residence',
    name: 'Puneet Residence',
    category: 'Residential',
    type: 'Residence',
    scope: 'Civil work with Interiors',
  },
  {
    id: 'alok-agarwal-house',
    architect: PROJECT_ARCHITECT,
    name: 'Alok Agarwal House',
    category: 'Residential',
    type: 'Residence',
    tagline: 'A Perfect Monsoon House',
    location: 'Gujar ki Thadi, Jaipur',
    scope: 'Interiors and Landscape',
    year: '2012–13',
  },
  {
    id: 'e901-residence',
    name: 'E-901 Residence',
    category: 'Residential',
    type: 'Apartment Interior Execution',
    scope: 'Interiors',
  },
]

// Optional fields: tagline, location, year, architect, featured (shown on the home page)
// and cover (file name of the photo to show first; otherwise the first file is used).
export const projects = projectList.map((project) => ({
  ...project,
  images: getProjectImages(project.id, project.cover),
}))

export const featuredProjects = projects.filter((project) => project.featured)

export function findProject(id) {
  return projects.find((project) => project.id === id)
}

export function getAdjacentProjects(id) {
  const index = projects.findIndex((project) => project.id === id)
  const count = projects.length
  return {
    previous: projects[(index - 1 + count) % count],
    next: projects[(index + 1) % count],
  }
}
