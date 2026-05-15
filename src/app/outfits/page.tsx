import { OutfitsPage } from "@/components/outfits/outfits-page";
import { getRecommendations } from "@/lib/queries";
import { occasions, type Occasion } from "@/lib/domain";

export default async function Outfits({
  searchParams
}: {
  searchParams: Promise<{ occasion?: string }>;
}) {
  const params = await searchParams;
  const raw = params.occasion?.toUpperCase();
  const activeOccasion = (occasions.includes(raw as Occasion) ? raw : "COMMUTE") as Occasion;
  const outfits = await getRecommendations(activeOccasion);

  return <OutfitsPage outfits={outfits} activeOccasion={activeOccasion} />;
}
