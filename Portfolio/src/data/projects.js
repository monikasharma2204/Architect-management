import { getProjectImages } from '../utils/images.js'

export const PROJECT_ARCHITECT = 'Sanjay Kothari (Kaleido Studios)'

export const PROJECT_CATEGORIES = ['Residential', 'Restaurants', 'Showrooms']

const projectList = [
  {
    id: 'the-meraaki-kitchen',
    name: 'The Meraaki Kitchen',
    category: 'Restaurants',
    type: 'Restaurant',
    tagline: 'Feeling of Different Architectural Spaces',
    location: 'Civil Lines',
    scope: 'Civil work with Interior & Landscape',
    year: '2016',
    featured: true,
  },
  {
    id: 'vijay-lodha-house',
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
    id: 'the-tapri',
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
    name: 'Rajat Agarwal House',
    category: 'Residential',
    type: 'Residence Interior Execution',
    tagline: 'The Weekend House',
    location: 'NRI Colony',
    scope: 'Interior',
    year: '2013',
  },
  {
    id: 'alok-agarwal-house',
    name: 'Alok Agarwal House',
    category: 'Residential',
    type: 'Residence',
    tagline: 'A Perfect Monsoon House',
    location: 'Gujar ki Thadi, Jaipur',
    scope: 'Interiors and Landscape',
    year: '2012–13',
  },
]

export const projects = projectList.map((project) => ({
  ...project,
  architect: PROJECT_ARCHITECT,
  images: getProjectImages(project.id),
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
