import { CreateEventForm } from './create-event-form';
import {
  OrganizerAccessDenied,
  OrganizerLayout,
  requireOrganizer,
} from '../../organizer-layout';

export default async function NewOrganizerEventPage() {
  const session = await requireOrganizer('/organizer/events/new');
  if (!session) {
    return (
      <main>
        <OrganizerAccessDenied />
      </main>
    );
  }

  return (
    <main>
      <OrganizerLayout name={session.name}>
        <CreateEventForm />
      </OrganizerLayout>
    </main>
  );
}
