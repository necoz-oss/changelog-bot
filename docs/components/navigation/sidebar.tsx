type SidebarProps = {
  open: boolean;
  onNavigate: () => void;
};

const navigation = [
  'Home',
  'Introduction',
  'Setup',
  'Usage',
  'Configuration',
  'Guides',
];

export function Sidebar({ open, onNavigate }: SidebarProps) {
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
        {navigation.map((item, index) =>
          index === 0 ? (
            <a
              className='nav-item active'
              href='#home'
              key={item}
              onClick={onNavigate}
            >
              {item}
            </a>
          ) : (
            <span className='nav-item disabled' aria-disabled='true' key={item}>
              {item}
              <span className='soon'>Soon</span>
            </span>
          ),
        )}
      </nav>
      <div className='sidebar-footer'>
        <span className='status-dot' />
        <span>changelog-bot</span>
        <span className='version'>v0.14.1</span>
      </div>
    </aside>
  );
}
