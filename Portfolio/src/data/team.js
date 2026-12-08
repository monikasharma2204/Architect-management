import aadiPhoto from "../assets/images/our team/our-team-aadi.jpeg";
import animeshPhoto from "../assets/images/our team/our-team-animesh.jpeg";
import raviPhoto from "../assets/images/our team/our-team-ravi.png";

// Team shown on the home page and the Our Team page.
// `role` shows under the name; "\n" sets where it breaks onto a second line.
// `photo` is an image from src/assets/images/our team/; without one, initials show.
// `photoFocus` is the point of the photo to keep centred (CSS position, e.g. "50% 30%"),
// `photoOrigin` (optional) is the point the zoom grows from; it defaults to photoFocus.
// `photoZoom` enlarges the photo inside the circle so the face fills it.
export const teamMembers = [
  {
    id: "ravi-jain",
    name: "Ravi Jain",
    role: "Principal\nProject Manager",
    photo: raviPhoto,
    photoFocus: "50% 50%",
    photoZoom: 1.2,
  },
  {
    id: "aditya-jain",
    name: "Aditya Jain",
    role: "Architect &\nDesign Lead",
    photo: aadiPhoto,
    photoFocus: "52% 65%",
    photoOrigin: "54% 8%",
    photoZoom: 1.1,
  },
  {
    id: "animesh-ved",
    name: "Animesh Ved",
    role: "Senior\nProject Manager",
    photo: animeshPhoto,
    photoFocus: "45% 32%",
    photoZoom: 1.7,
  },
  { id: "mahinder-singh", name: "Mahinder Singh", role: "Assistant\nProject Manager" },
  { id: "jitender", name: "Jitender", role: "Assistant\nProject Manager" },
];

// Architects we build with, shown in the Collaborators band.
export const collaborators = [
  { name: "Ar. Sanjay Kothari", practice: "Kaleido Studio" },
  { name: "Ar. Deep Vaid", practice: "Eclectic Design" },
  { name: "Ar. Yash Joshi", practice: "Graphite Strokes" },
  { name: "Ar. Nikhil Agarwal", practice: "Design Atelier" },
  { name: "Ar. Neelesh Chopra", practice: "Onus Design" },
  { name: "Ar. Badrinath", practice: "Connecting Dots" },
];
