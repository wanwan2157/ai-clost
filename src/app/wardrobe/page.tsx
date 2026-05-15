import { WardrobePage } from "@/components/wardrobe/wardrobe-page";
import { getWardrobeData } from "@/lib/queries";

export default async function Wardrobe() {
  const garments = await getWardrobeData();
  return <WardrobePage garments={garments} />;
}
