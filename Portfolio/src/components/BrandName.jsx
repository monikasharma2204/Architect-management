import { company } from "../data/company.js";

export default function BrandName() {
  return (
    <span className="font-serif font-medium tracking-[0.01em]">
      {company.name}
    </span>
  );
}
