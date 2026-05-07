export default function SettingsLoading() {
  return (
    <div className="container max-w-2xl space-y-8 py-10">
      <div className="space-y-2">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-muted/30" />
        <div className="h-4 max-w-md animate-pulse rounded bg-muted/20" />
      </div>
      <div className="h-48 animate-pulse rounded-2xl bg-muted/15" />
      <div className="h-40 animate-pulse rounded-2xl bg-muted/15" />
    </div>
  );
}
