import { HomeDashboard } from "@/components/home/home-dashboard";
import { getDashboardData } from "@/lib/queries";

export default async function Home() {
  const data = await getDashboardData();
  return <HomeDashboard data={data} />;
}
