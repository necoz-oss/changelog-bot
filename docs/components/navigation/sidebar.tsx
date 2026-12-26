import Link from 'next/link';

type SidebarProps = {
  open: boolean;
  currentPage: 'home' | 'introduction';
  onNavigate: () => void;
};

const navigation = [
  { label: 'Home', href: '/', page: 'home' },
  { label: 'Introduction', href: '/introduction', page: 'introduction' },
  { label: 'Setup', disabled: true },
  { label: 'Usage', disabled: true },
  { label: 'Configuration', disabled: true },
  { label: 'Guides', disabled: true },
];

export function Sidebar({ open, currentPage, onNavigate }: SidebarProps) {
  return (
    <aside
      id='docs-sidebar'
      className={`sidebar${open ? ' is-open' : ''}`}
      aria-label='Documentation'
      aria-hidden={!open}
      inert={!open}
    >
      <p className='sidebar-label'>Documentation</p>
      <nav aria-label='Documentation navigation'>
        {navigation.map((item) => {
          if ('disabled' in item) {
            return (
              <span
                className='nav-item disabled'
                aria-disabled='true'
                key={item.label}
              >
                {item.label}
                <span className='soon'>Soon</span>
              </span>
            );
          }

          const isActive = currentPage === item.page;
          return (
            <Link
              className={`nav-item${isActive ? ' active' : ''}`}
              href={item.href}
              key={item.label}
              aria-current={isActive ? 'page' : undefined}
              onClick={onNavigate}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className='sidebar-footer'>
        <span className='status-dot' />
        <span>changelog-bot</span>
        <span className='version'>v0.14.1</span>
      </div>
    </aside>
  );
}
