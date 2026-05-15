import { notFound } from "next/navigation";

import { GarmentDetailPage } from "@/components/wardrobe/garment-detail-page";
import { getGarmentDetail } from "@/lib/queries";

export default async function GarmentDetailRoute({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getGarmentDetail(id);

  if (!detail) {
    notFound();
  }

  return <GarmentDetailPage detail={detail} />;
}
