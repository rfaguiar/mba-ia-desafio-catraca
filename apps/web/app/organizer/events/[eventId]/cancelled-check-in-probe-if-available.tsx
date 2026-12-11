import { CancelledCheckInProbe } from './cancelled-check-in-probe';

type CancelledCheckInProbeIfAvailableProps = {
  eventId: string;
};

export function CancelledCheckInProbeIfAvailable({
  eventId,
}: CancelledCheckInProbeIfAvailableProps) {
  if (process.env['F08_PREPARATION_PROBES_ENABLED'] !== 'true') {
    return null;
  }

  return <CancelledCheckInProbe eventId={eventId} />;
}
