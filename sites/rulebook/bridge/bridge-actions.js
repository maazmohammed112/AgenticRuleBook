import { shared } from '../site-actions.js'
export function registerActions(actions){actions.register({...shared,availability:'bridge',callerOrigins:["http://127.0.0.1:4181","http://127.0.0.1:4182","http://127.0.0.1:4183"]})}
