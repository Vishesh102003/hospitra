import RetroErrorScreen from '../components/ui/RetroErrorScreen';

export default function NotFound() {
  return (
    <RetroErrorScreen
      code="404"
      title="Page Not Found"
      message="The page you are looking for might have been removed, renamed, or is temporarily unavailable."
      actionLabel="Return to Home"
    />
  );
}
