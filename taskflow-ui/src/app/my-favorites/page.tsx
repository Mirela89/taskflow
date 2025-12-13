import { redirect } from "next/navigation";

export default function MyFavoritesRedirectPage() {
  redirect("/my-tasks?favorites=1");
}

