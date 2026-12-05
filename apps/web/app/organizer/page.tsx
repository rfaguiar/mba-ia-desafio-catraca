import Link from 'next/link';
import { getAuthorizationResources } from '../../lib/authorization';
import {
  OrganizerAccessDenied,
  OrganizerLayout,
  requireOrganizer,
} from './organizer-layout';

export default async function OrganizerPage() {
  const session = await requireOrganizer('/organizer');
  if (!session) {
    return (
      <main>
        <OrganizerAccessDenied />
      </main>
    );
  }
  const resources = await getAuthorizationResources();

  return (
    <main>
      <OrganizerLayout name={session.name}>
        {resources === null ? (
          <p role="status">Área do organizador temporariamente indisponível.</p>
        ) : (
          <ul className="resource-list">
            {resources.map((resource) => (
              <li key={resource.id}>
                <Link
                  href={`/organizer/events/${encodeURIComponent(resource.id)}`}
                >
                  {resource.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </OrganizerLayout>
    </main>
  );
}
