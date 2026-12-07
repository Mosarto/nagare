import { Link } from '@tanstack/react-router'
import { subNavOf } from '../../../controllers/nav'
import { MeshLayer } from '../../mesh/layer'
import '../library/library.css'

export function SubNav({ pathname }: { pathname: string }) {
  const sub = subNavOf(pathname)
  if (!sub) return null
  return (
    <nav aria-label={sub.label} className="subnav">
      <ul>
        {sub.items.map((item) => (
          <li key={item.to}>
            <Link
              to={item.to}
              className={item.current === 'page' ? 'mesh-host' : undefined}
              aria-current={item.current ?? undefined}
            >
              {item.current === 'page' && <MeshLayer radius="62.4375rem" />}
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
