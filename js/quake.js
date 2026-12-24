// A real earthquake: how the ground moved at El Centro, California, on 18 May 1940 (magnitude 6.9).
// Worked out from the published accelerations (vibrationdata.com, from the PEER strong-motion database): integrated twice, slow drift removed,
// ten steps a second. Each letter is the change in millimetres since the step before (A = -31, f = 0, + = 31).
import { clamp } from './kit.js';
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export const ROWS = {
  NS: ['ofdccZaXVWaeheeoxziTPd4yvyodWTPRUcieWRST', 'aegr4yijp1uhZRJLOaggfgghihfedggffefgikpp', 'nkifhlhYVWdcXeeYdfehkjkjokkkgfehhfbVPSbq', 'rhaSVYbcbbfinmkkgfehcbYejjjfeedehgeejkig', 'fehegigfedjkkhfbYYdeffgeegjjhgefgeefggda', 'ZchffhgkgehikmhggdZZdedghhfdhigedfdccddf', 'edZfbZbgjfZZdeZZfmkikouqhedeikjkkjieedZb', 'cbedffeecegfecefffeffhgbdefcbceggfddeffd'],
  EW: ['bjklnopqspmigjfXOQckZMILINONSYhlqqtxzqlh', 'fddZfnmcUXehjnurklkggehgheghhgdhdagjfegi', 'faWTTNPWYXahpstsmkhhidbeggdbbdegcTTjx4vv', 'leYUZbaZcggggfedaadddciifgeefaacbZbeghhm', 'mjimmjkljfefffedgjdaYZbffgehljefcbaegeae', 'gceefloldfjhjkiebcaddccfhgehefdceeceedYY', 'efhcdcbgdTTakhjjmplnsomgdgfikjklmljhgfcc', 'cbbaaZbbabcaccbcdehigfhijgghfdefffeefgih'],
  UP: ['hgeeffdffgkjffgffgjhgeeffbaZaccccYdjihgf', 'fggffeffffhhhfggghhggffefgiihhegfhhfedde', 'ccccdeffgggfffghhiiieffddefeeefefeegifca', 'bcffffhghfihhgghhihhgedcbcddfegffeffffgg', 'hgfgffgeefeffffffeefeefeggeeeegffffffggg', 'hihhigfffeddedefeeffdeeefggfggffgffgfggg', 'fffggffggfeefffedeeefefegfeegfgffgfffeee', 'gfgfggffgfgffggfffeffffffffeffdeeeeeedff']
};
const track = k => { let p = 0; return Float32Array.from(ROWS[k].join(''), c => (p += A.indexOf(c) - 31) / 1000); };
const NS = track('NS'), EW = track('EW'), UP = track('UP'), N = NS.length;
export const LONG = N / 10, REAL = 6.9;
const at = (a, t) => { const i = Math.floor(t), f = t - i, q = j => a[clamp(j, 0, N - 1)], [p0, p1, p2, p3] = [q(i - 1), q(i), q(i + 1), q(i + 2)]; return p1 + .5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0))); };
/** Ground movement in metres after t seconds: [north-south, up, east-west]. The recording repeats, with a soft start and end. */
export function ground(t) { t = Math.max(0, t) % (LONG + 1.5); if (t > LONG) return [0, 0, 0]; const e = Math.min(1, t * 2.5, (LONG - t) * .7), s = t * 10; return [at(NS, s) * e, at(UP, s) * e, at(EW, s) * e]; }
/** The slider: magnitude 3 to 9.5. Movement grows with magnitude by a rough rule (about double for each whole number); at 6.9 it is the recording itself. */
export const magnitude = k => 3 + 6.5 * k, size = M => Math.pow(10, .3 * (M - REAL)) * (M < 4 ? Math.max(0, M - 2.6) / 1.4 : 1);
