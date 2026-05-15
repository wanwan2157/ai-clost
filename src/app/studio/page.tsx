import { AIStudio } from "@/components/studio/ai-studio";
import { getWardrobeData } from "@/lib/queries";

export default async function StudioPage() {
  const wardrobe = await getWardrobeData();
  return <AIStudio wardrobe={wardrobe} />;
}
