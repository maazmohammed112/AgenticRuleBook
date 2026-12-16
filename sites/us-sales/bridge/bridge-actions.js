import { shared } from '../site-actions.js'
export function registerActions(actions){actions.register({...shared,availability:'bridge',callerOrigins:["http://localhost:4180"]})}
