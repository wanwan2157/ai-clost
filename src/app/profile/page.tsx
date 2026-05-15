import { ProfilePage } from "@/components/profile/profile-page";
import { getDashboardData } from "@/lib/queries";

export default async function Profile() {
  const data = await getDashboardData();
  return <ProfilePage data={data} />;
}
