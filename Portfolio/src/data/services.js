import { getProjectCover } from "../utils/images.js";
import rawMaterialImage from "../assets/images/services/architecture-design.jpeg";

export const services = [
  {
    name: "Project Management",
    note: "Project co-ordination since 1994",
    image: getProjectCover("pc-totuka-and-sons", 4),
    imageAlt: "Interior executed for P C Totuka and Son’s",
  },
  {
    name: "Civil Construction",
    note: "Individual residential projects",
    image: getProjectCover("alok-agarwal-house"),
    imageAlt: "Civil work at the Alok Agarwal House",
  },
  {
    name: "Interior Execution",
    note: "Offices, residences and showrooms",
    image: getProjectCover("the-tapri"),
    imageAlt: "Interior execution at The Tapri restaurant",
  },
  {
    name: "Architectural Design",
    note: "Creative concepts, space planning and architectural drawings",

    image: rawMaterialImage,
    imageAlt: "Illustration of raw construction material",
  },
];
