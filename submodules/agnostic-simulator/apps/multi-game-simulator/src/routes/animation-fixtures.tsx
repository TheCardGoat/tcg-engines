import { useLocation, useNavigate } from "react-router";
import AnimationFixturesPage from "../components/AnimationFixturesPage";

export default function AnimationFixturesRoute() {
  const navigate = useNavigate();
  const { search } = useLocation();
  return (
    <AnimationFixturesPage
      search={search}
      onNavigate={(path) => void navigate({ search: new URL(path, window.location.href).search })}
    />
  );
}
