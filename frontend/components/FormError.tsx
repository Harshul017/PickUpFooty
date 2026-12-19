export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-control border border-urgent-line bg-urgent-tint px-3.5 py-3 text-sm text-urgent-deep"
    >
      {message}
    </p>
  );
}
