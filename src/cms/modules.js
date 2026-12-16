// Add a module here to get a nav item, a route (#/cms/<id>) and an entry in "Data sources".
// `tabs` = the spreadsheet tabs the module reads, so Data sources can show what is connected.
import Dashboard from './Dashboard.jsx'
import Tms from './Tms.jsx'
import WebDash from './WebDash.jsx'
import Sources from './Sources.jsx'
export const APP = { name: 'SME TerraCore – Central Management System', short: 'SME TerraCore CMS' }
export const MODULES = [
  { id: 'dashboard', label: 'Dashboard', Component: Dashboard, tabs: ['Dispatch'] },
  { id: 'tms', label: 'Vehicle log', Component: Tms, tabs: ['Dispatch', 'Transporters', 'Settings'] },
  { id: 'website', label: 'Website dashboard', Component: WebDash, tabs: ['Dispatch', 'Settings'] },
  { id: 'sources', label: 'Data sources', Component: Sources, tabs: [] },
]
