import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { adhanPlayer, claimAdhan } from './adhanPlayer';
import type { PlayOutcome } from './adhanPlayer';
import { addDays, civilDate, computeDay, currentPrayer, effectiveMethod, nextPrayer, startOfDay } from './calculation';
import type { PrayerMoment } from './calculation';
import type { City } from './locations';
import { browserTimeZone, distanceKm, guessFromTimeZone, loadCities, locationFromCity, locationFromPosition } from './locations';
import { prayerStorage } from './preferences';
import type { CivilDate, MethodId, PrayerDay, PrayerLocation, PrayerPreferences } from './prayer.types';

/** How long after its time a prayer is announced on the bar. */
export const ANNOUNCEMENT_MS = 5 * 60_000;
/** The sound starts only at the time itself: a page opened later than this announces without sound. */
export const ADHAN_START_MS = 90_000;
/** A safety net under the exact timers: a device that slept wakes up to the right state within this time. */
const RECHECK_MS = 30_000;
const GEOLOCATION_TIMEOUT_MS = 15_000;
const GEOLOCATION_MAX_AGE_MS = 6 * 3_600_000;

export type LocateOutcome = 'found' | 'denied' | 'unavailable' | 'unsupported';

export interface PrayerSnapshot {
  location: PrayerLocation;
  date: CivilDate;
  today: PrayerDay;
  method: MethodId;
  next: PrayerMoment | null;
  /** The prayer whose time has just come, for as long as the bar announces it. */
  current: PrayerMoment | null;
  afterMaghrib: boolean;
}

export interface PrayerTimesState {
  /** `null` until a place is known: a browser without a usable time zone, before the visitor chose a city. */
  snapshot: PrayerSnapshot | null;
  location: PrayerLocation | null;
  preferences: PrayerPreferences;
  locating: boolean;
  /** True when the browser refused to start the sound for the prayer being announced. */
  adhanBlocked: boolean;
  adhanPlaying: boolean;
  /** Whether the platform set an Adhan recording; without one an alert tone is what sounds. */
  hasRecording: boolean;
  updatePreferences: (patch: Partial<PrayerPreferences>) => void;
  chooseCity: (city: City) => void;
  locate: () => Promise<LocateOutcome>;
  playAdhan: () => Promise<PlayOutcome>;
  stopAdhan: () => void;
}

/**
 * The governorates of Egypt with their outlines, so the bar can name the governorate of a position without sending
 * the position anywhere. From Natural Earth (public domain), simplified to a few hundred metres and written in the
 * "encoded polyline" format with three decimals.
 */
const GOVERNORATES: [ar: string, en: string, outline: string[]][] = [
  ['شمال سيناء', 'North Sinai', ['u}{@o{aApLcDlTkH|Ck@rAC`@K|@s@tAPx@?dByBZUvSkGpCOjKeDlEs@hCBn@MpB}@qBbYoAxFkBfFeCtKoF~NcEzf@TdPwAp@uKVyDd@mFhB}FvDa@J{EHuTpAkDBGoDa@sCsCiIL?T~@fAlBN`Aj@lBd@hD?_BJ?LZ?{@GWQK?KHA@[cAyB[gBMSPq@JTJ?YcAO??t@K?IYFa@j@q@f@K?ZRaA?_@SYM?MZK?]_BMFu@U?Lh@t@JJLKDfAQnAE}@gByA[aBg@{@?a@J??t@L?NWpB}A`@~@MB@HJ?Ra@XQ\\@`@T_@mBBaAK?MX?LL??JM?c@iBS[?ONNLOM]XW?Mg@@A]KpAMyEe@NGw@c@?L]Eg@l@uBJqCNe@M?Jm@CaA{A{KcCaKiDqHjAq@', 'k|{@_e`AJ{@Vu@z@uAYj@sBtHGx@@}@', 'u~{@mr_AYs@^yHHb@YtDNbAE^Nt@nBnF\\h@]UkBqF']], // SIN
  ['أسوان', 'Aswan', ['u}i@mo|@?vBqHoBq@Ak@Pg@j@WjAXjAr@p@jDzAq@d@mAjBQPk@Ly@Ui@]k@u@c@aBSgEu@aCq@eAgDkC}@]mAOkBJuB`@_AD}@Us@c@q@w@[gB?m@j@kDAk@wG{RQqAHq@hB}C?{C\\e@v@i@BSGUmDoB}E}@kB_AsD{@iEaBgGsF_AS_@@c@LIR^dHEfEMpASj@UN]FeDs@mFu@}BaBg@k@a@eAk@gHSo@UKY?y@b@sA|Cc@f@}@Lw@E}@M{@m@W{AB_CMiAg@cAu@i@{AWe@?kB\\iFWcDPwDGoAIaDkAkAQoBVkBd@cE`BiF\\uBt@yAjAq@dAuA`Do@eAQIgCEm@OxGuKvAiAjBeArBg@tBQjGEfAMvL_Ft@?nBl@nF`Eb@P|Ch@fCPtIw@l@SnAm@jDgAf@_@hAeB`Ak@dFSt@H|@h@rABxDk@|C{Ax@IfAR|DpArA|AnBr@z@t@ZJVCf@a@jAiCt@mC`@c@l@YfAiAxGaBp@CVFFd@Mh@yA`CyC~CYn@Q~AVbDG|@k@dAiBlBMVAf@`@Zz@RpAbAjDG|@Ph@X|@r@vIlKf@hAXxAN~AEhCq@vBgBdBcAzAUj@Bj@`@`@j@TrI`CvB~A`AdBZhD|BbBNTlEhM^l@p@l@']], // ASN
  ['البحر الأحمر', 'Red Sea', ['u}i@yo~@?j_AmBy@q@m@_@m@mEiMOU}BcB[iDaAeBwB_BsIaCk@Ua@a@Ck@Tk@bA{AfBeBp@wBDiCO_BYyAg@iAwImK}@s@i@Y}@QkDFqAcA{@Sa@[@g@LWhBmBj@eAF}@WcDP_BXo@xC_DxAaCN}@IQWGq@ByG`BgAhAm@Xa@b@u@lCkAhCg@`@WB[K{@u@oBs@sA}A}DqAgASy@H}CzAyDj@sAC}@i@u@IeFRaAj@iAdBg@^kDfAoAl@m@RuIv@gCQ}Ci@c@QoFaEoBm@u@?wL~EgALkGDuBPsBf@kBdAwAhAyGtKu@~@}@j@y@TuC`@eC?iBk@kDaDkEmFm@e@_EeBs@QeBMyEViCp@mChBy@dAo@vAi@zCG|BT`DnDrKJz@oFrE{At@m@f@[v@m@zDo@xAYXeBnAu@^oCXkDtBaA^kAvAqEnIoKtEeAl@qCxCaBlCo@^qA\\w@j@cAdBc@~BkAhEiBbEeAj@qAXkFC_Ec@kCF}DbAsFZoA\\qEtB}Eb@oAQeCy@iDkByPmAwCs@cAi@}CeCcDsByDkDmEaBkBBsAG|CqCl@w@pBiAhAoAx@aBrEeW`@uAc@qG@_EuFkS]y@[wBA_E~@Gv@h@FTPDRM`CLdB_BpAOp@u@dBqAJgAh@k@z@[pI_Bt@sBbAiAb@QT{@r@S`By@LQJ@?L~@yAj@e@h@B`@]h@KxCuCh@U\\{@~@MTcAfAaATk@v@BPe@EU\\QPk@RyArBmCtAk@f@e@zAk@tB_@?f@k@VaAlC?Ll@Pb@Qz@{@l@USw@BMv@Hn@^t@kAv@a@J?cAbA?Nh@O?Ne@J@`@Zf@`@TTo@~ByA\\Lf@?x@wBV]pAMdA}@~B[ZMv@aAjBgE`@Y`B?ZXtBWZSr@gAj@c@`@OC\\^?ZMp@g@rB}@n@mARI~AOTN@^Yf@d@V|@BpBKvBf@x@QT[`@aBZS|@SlA_At@]nDcA~EqC~IgDdBmAjDkAdE{CpAc@rDeC|AyAvHkD|A[rAo@dBUv@c@bBuAlBk@rA{@rAW`LgG~@Gt@UlAgAnBG`AOVOnAiBx@c@tDy@rBgAT[`@Az@`@v@AZqAjDaBzDoGl@i@`EiAt@u@bBkACa@w@`@CSf@g@Tw@bAgAv@]x@C`@}@I}@n@oCZ]xAi@j@c@PLmAfAAZj@dB]lAE|AMd@y@x@WhAJPl@Zz@L~AMnC^r@ODe@XOh@FdBG~FJtB\\\\GtA}@xAo@^E~A@hFq@rC{A`CcAtDYdBu@~AsAZu@{BpA@g@PY~@]pB[R_@vB}At@kAd@kBd@y@j@oHn@yC`@w@tAaBn@_@zAIz@a@|A{BV{@_@D?Il@i@v@HrAa@v@gC|@mB|AwB`DuDPe@A]_@QXq@X[rAk@dAkBNm@`BEh@Z']], // BA
  ['مطروح', 'Matrouh', ['a{u@ixo@wbA?sBLkB`@}IdDeARmAB_EQqA\\wCdBqALiBa@sADuJjDcCjAmAAkGsCwAgAu@}@wCsBeAg@iBWiC}@mBSuCw@cAKoAZaDtAeBX{BdAg@LuEn@cD?gDRiA?}@WcFeIiDgAeAw@sA}BnCU~@Uh@c@LoC`@mAIcCPcAQc@OkBqAcIkBwJKyAFcE|DuW`AaQX_AAkCx@oCTqA?{AYkBh@{@L}@Xu@d@}BJgCJq@R_@Q_@GG?uCJ[LMLBf@SRW^CvB{@~@gBz@{GSk@l@cBQuBaBiFCa@JS\\Id@CxAg@pAM\\{@J_B?gJj@aBC{@XgDm@_CEm@De@|@mBBaBbCyKn@mBDo@JKfAUFMfD_KKaII{@mFwPcAiBe@sA`i@u@hD}AbUah@|Xro@zb@rg@jGrKjJpp@t@rCxA|AhAv@~q@~Y@nqC']], // MT
  ['الوادي الجديد', 'New Valley', ['qys@ixo@se@?AucJbA`@lAFt@E|@U`JyDl@a@~FgHr@aB`AwDn@eAzA}AdNsGrHuGnC}Dl\\cYlG}Hr@gBNaA@w@MaBm@oDaEmMWqCLsA^g@f@]|@ObABz@XxC~AtBTrAb@z@r@bErGv@x@x@d@~@FnGgA~Gs@fA]v@e@f@i@bC}DtAaDp@eAxAkAtBu@hF]bEaBjBe@nBWjAP`DjAnAHvDFbDQhFVjB]d@?zAVt@h@\\j@V`BBlDNl@`@`@XJtBR|@Mb@g@rA}Cx@c@X?TJRn@j@fH`@dAf@j@|B`BlFt@dDr@\\GTORk@LqADgE_@eHHSbAOb@Ft@\\lDnD~@p@hE`BrDz@jB~@|E|@lDnBFTCRw@h@]d@?zCiB|CIp@PpAvGzR@j@k@jD?l@NjA`@v@nA~@|@T~@EtBa@jBKlAN|@\\fDjCp@dAt@`CJtCRbBj@jA`Av@x@Tj@Md@e@x@wAp@e@fEfBNZAtfK']], // WAD
  ['السويس', 'Suez', ['{dy@ww~@q@t@Qf@SIW]w@?g@XeAnASWSJEMo@l@O_@u@??JdA\\f@YXC?NWBMNATLXK`@Td@d@`@`@Pb@@\\KR[Hm@Xb@nFdEzAx@^JpA@`@HZZN?h@k@dAa@RUlA}B|A{A^_Ar@w@x@o@d@SrB[|@[b@Yn@DbEu@@~DZvB\\x@tFjSA~Db@pGa@tAao@_C{AFsDMyKh@aEr@qBBUqUJkDj@uATcD]mA_AmAWoAE_AV{JxDe@tKWvAq@']], // SUZ
  ['جنوب سيناء', 'South Sinai', ['arx@kccA`@r@lAj@FXDOH?P\\JDHGHZNMrAbAXh@`@VHNf@OpA^dB?VHl@x@z@Ht@\\pC?j@Wl@@j@lAb@Lt@KtBA`@t@x@K\\?TJf@YTRn@CVRl@Lx@n@zAZhBnAbAZ@H|@Yd@V`AtALKJXXNnBX`@ZfA`@x@BdAYl@NrBsA`C^v@Vv@a@lC`@LOLbAn@TLXZJRnALOzAb@PR?LWb@JLj@JTPXORXNd@Dr@h@M?gAL??LL?f@[MZJA@KL??Ly@j@y@jA[~E[n@oCbCCZiBjCAXNVs@XJLqAlBa@RU|@q@As@~Ac@?}@~@k@T]C[\\?JN??L[VgB`@OHHLyBpAiCdG_BbAw@|@K?sA~BQRy@^_@l@OKN??OaALC`@XNZc@I`@WRuBR}An@qDaAi@b@g@H[n@c@J}BNc@UsBV[WYLUV@Je@NEPFRWRk@hAgAb@a@h@m@`@KZ[JqAxA_@jAq@bAkBb@Uj@OLwAj@iAGa@FUt@}@~A?MMFM^MKM??J`@NTO?ZiAO}AAoAVg@|@c@KuAJyAYa@@e@JeA|@YFwFuKUePbE{f@nF_OdCuKjBgFnAyF']], // JS
  ['بورسعيد', 'Port Said', ['qb|@a_~@b@sC^EXSP]J}@|@{@|AyBrAy@fAoBTcAjDCaHdQHh@oBDuAOa@He@`@QBMWUt@']], // PTS
  ['الدقهلية', 'Dakahlia', ['{a|@eb}@MHTmAj@IRu@b@q@_@MWY^HVI?XL??YLNLAO[NMO??M\\HPGAQ]ICWq@eAJk@?ZL?J[Y[L[t@LK[ZFJRr@M\\h@L?Ce@WQ?KXCh@nABx@j@dA^jDGh@LbAAl@`CrAjBhBjAh@p@~AfACtAzAPx@E`AFp@AfCPfALPf@\\bADxEm@f@Hl@l@Ij@PdAc@rA{A]u@AqC\\OBITeCTm@`@a@qA[B[b@Mg@SXo@g@W@_@NYCSQSaAaAQY@CDZjBMn@KJgDe@HUc@gAE_@QFk@l@Q@mAY}BHwCCkCVgAp@o@Ma@q@cAqCVy@t@qApAoEJ_Bn@Vv@pAb@`@PBHQPeBp@GBk@Xs@`@WDSQ_@s@AM}@j@OHD\\KFDKn@\\LNe@TBRZJfAr@Kh@b@H`@j@KFMAWqAoBWs@QyAc@}@']], // DK
  ['الشرقية', 'Sharqia', ['}u{@{w}@KF?i@]HKWJA@YUFMOAU`@UFYCy@Wo@c@Uc@B]d@@s@lBCTr@LfA', 'qx{@gr}@VQDQL?J`@\\PJYIS@a@FML??LL?Xk@?[MWK??\\MRg@PXyAp@a@d@_Az@Sp@B\\J~@x@jAZ|B`AjA@hBYr@RlAh@tCdCv@|@Zt@V`E?tA[`CHHh@G~@_Ap@SfAEnE{@hHpNsD~Kc@b@yBp@qAhAc@Pe@n@w@AeAYa@Co@_@]s@qAyAg@IyEl@cAEg@]MQQgA@gCGq@DaAQy@uA{AgABq@_BkAi@kBiBaCsA@m@McAFi@_@kDk@eACy@']], // SHR
  ['الإسماعيلية', 'Ismailia', ['ou{@}w}@?EMFQkDm@eD`HeQtTqApDCbAMdG{DlFiBWzJD~@VnA~@lA\\lAUbDk@tAKjDTpUuEvAiItAg@h@m@^SAIIZaC?uAWaE[u@w@}@uCeCaC}@iBXkAA}BaAkA[_Ay@w@OsARe@~@']], // IS
  ['دمياط', 'Damietta', ['}f|@et}@Gt@WVg@hA?Vq@Pa@b@As@kDvCOx@ZRMZX?KZf@J?g@THn@]XD?ML??LZM?Lk@RKn@OGJV^JASKGLg@J??LZGLo@N`@On@HABPZ]\\ZVDJQ@i@L?M`ALZKL?L`@LVYFX^KVt@ZBPKDUIU~@\\b@|@PxAVr@pAnB@VGLk@JIa@i@c@s@JKgAS[UCOd@]MJ]?QGEOJWE]FMF?JLp@r@@P^ERa@VYr@Cj@q@FQdBURi@g@w@qAo@W?q@kAmHuAsDUgA@mAZ_AlAe@fA_Ax@YrA_BPiA']], // DT
  ['كفر الشيخ', 'Kafr El Sheikh', ['gl|@{jz@c@t@y@\\c@KdA_CT{@FiAIuA_AyGuDqQL?~@vEtBbGp@tALt@l@jAVjCf@\\L?Hu@I[N]Cw@Mu@SW_@QHg@x@aA?Kc@Ma@][e@Qo@`@kAKiAJWBNHADYIa@e@}@CLWMXcALM[_@g@UQJc@g@_@AGKFgBP_@XI@QCOUSOb@Ie@m@d@q@nAc@~AAxAYcAUiDD_Ap@wDbBaGbApCl@x@b@DfAq@jCWvCB|BIlAXPAj@m@PGD^b@fAg@r@Ef@Hl@`@j@O`AChBPNpA@hAXNPL^FnCVz@NDHT?z@Lx@i@hC@Ld@P]Tg@p@aA?oAx@m@|AsBzAYp@[TELLf@?b@sAR?LL?MZK?s@i@e@Ii@Cc@FWR]p@\\PO^u@PSl@wA@WR']], // KFS
  ['البحيرة', 'Beheira', ['ib|@cxy@RkAFiAd@v@H@DOLVNGVi@i@sATHJI@Y_AeANKi@O?Kd@CNWaA[M\\X|AK??[M?LvCM?OkAa@eA_ByB{@i@oA[sAGeAN?MjA[XYJiAVSvAARm@t@QN_@]Q\\q@VSb@Gh@Bd@Hr@h@J?LO?KM??MrAS?c@Mg@DMZUXq@rB{Al@}APO|@i@`A?f@q@\\ULVjAq@^It@j@RDNaAh@E^NZl@KyAJQP@VlAz@l@VCF[Gm@`@I|@l@R[TKpBGp@M`@WPi@L?T`@`@EHI@k@v@Jf@ZxAg@hAP\\C`@y@TKTzAZJZKtU~[pCnAcU`h@iD|AyFuBqAyAcCeIk@gA{@aAyCgB}Bv@_BzAsD`Cc@Lm@DaC{Au@PSf@]Re@DOMk@qBuA}C_Au@']], // BH
  ['الإسكندرية', 'Alexandria', ['cq{@{xx@e@i@yDeHs@_@Ju@Wy@gA}AUPHVc@Y?OTK?M}AsBYu@o@g@Ok@c@o@CLK?Ww@v@Df@}@LB`ErB~@t@tA|Cj@pBNLd@E\\SRg@t@Q`CzAl@Eb@MrDaC~A{A|Bw@xCfBz@`Aj@fAbCdIpAxAxFtB']], // ALX
  ['القاهرة', 'Cairo', ['o`z@}g}@pBC`Es@xKi@rDLl@xf@YPaA[iA?sAN_Ct@qAfAc@HuEa@s@sCm@UFw@a@oAMaBKsHiHqN']], // C
  ['الجيزة', 'Giza', ['mdw@iby@lVbIfH|FfElHlL|[~AlCdCbBrGnC?~qA_r@_ZiAw@yA}Au@sCkJqp@kGsK{b@sg@}Xso@qCoAuU_\\Nc@g@_AJu@FMz@EZMVeALO|AQTWHkAWk@?a@|AyCd@k@JYFmAV]d@GtE`@b@IpAgA~Bu@rAOhA?`AZXQm@yf@zAG`o@~BcE~UiAfCcBdBwAr@m@v@}CpCe@Gi@DaAh@c@`AOx@ClCqPnCoBrCl@bLfDbLzDhJdBpCxWd\\vNpA']], // GZ
  ['المنيا', 'Minya', ['g`u@y}v@sGoCeCcB_BmCmL}[gEmHgH}FmVcIk@w~@`@c@~AyHpOhAhDjBpDdAx@@~Ei@xDkBnA]rF[|DcAjCG~Db@TtEk@hCLdCSt@cAa@']], // MN
  ['الفيوم', 'Faiyum', ['olx@{v{@dAnAdClAlApApCbB`CfClAfDjE~XF~AsAbCkCdZyWe\\eBqC{DiJgDcLm@cLnBsC']], // FYM
  ['بني سويف', 'Beni Suef', ['_rw@wez@G_BkE_YmAgDaCgCqCcBmAqAeCmAeAoABmCNy@b@aAl@_@f@OnCNjBC`DfAnAr@tCpCbDrB|CdCbAh@|Ad@`BP_BxHa@b@j@v~@yCq@wNqAjCeZ']], // BNS
  ['المنوفية', 'Monufia', ['c_z@ir{@IjAUV}APMNWdA[L{@DSbAf@~@Ob@[J[KU{AUJa@x@]BiAQyAf@g@[w@KAj@IHa@DUa@M?Qh@a@Vq@LsABa@gAIgBY_AAm@FS`@a@F_@T[?oAOq@jAu@FCEg@FgARs@R[ZMtBiCFXWh@b@Nn@Oz@`Bb@AXdATP`@@r@ROJIb@bAKVf@I|@ZUx@iAjBDLMvAEfBcA}AxC?`@']], // MNF
  ['القليوبية', 'Qalyubia', ['{}y@su|@JrHL`Bb@zAKd@v@f@j@fCe@FMH]zBe@j@oAz@oBLMLkBEy@hA[TH}@Wg@cAJHc@NKs@Sa@AUQYeAc@@{@aBo@Nc@OVi@GYYTm@Eb@sAQeAHk@`A~AXT|Bf@v@@d@o@b@QpAiAxBq@b@c@']], // KB
  ['الغربية', 'Gharbia', ['o|z@gp{@UZG^a@`@Ih@\\vANzBZr@s@NSZ}@m@a@HFl@GZWB{@m@WmAQAKPJxAg@w@i@GSFO`ASEu@k@_@HkAp@MWe@QAMh@iCMy@?{@IUOEW{@GoCM_@OQiAYqAAQOBiBNaAa@k@Im@Dg@f@s@EV~ALbATJKLo@[kBBEXA`APR`ARPXB^OVAn@f@RYLf@Zc@ZC`@pAl@a@rAGp@MHU`Da@t@@zA\\l@DWh@sBrBSr@GfADf@sAx@Np@']], // GH
  ['سوهاج', 'Sohag', ['e`r@{_~@AZu@xAg@f@yAx@UXCVP^r@l@LXTnCTh@`AnAm\\bYoC|DsHtGyAyDsBsBHo@bA_AvAo@f@k@Ns@GoApEoIjAwA`A_@jDuBnCYvBoA|@y@n@yAl@{DZw@l@g@zAu@nFsEr@t@']], // SHG
  ['قنا', 'Qena', ['yfr@qw}@BWTYxAy@f@g@t@yA@[AUs@u@K{@oDsKUaDF}Bh@{Cn@wAx@eA~AmAzAq@zA[rCUtB@hBZ~DdBl@d@jElFbC`CnAr@`AVdC?tCa@bBo@hAqAl@NhB?n@Nn@dAcC|Dg@h@w@d@gA\\_Hr@qFdA}AEy@e@w@y@cEsG{@s@sAc@uBUyC_B{@YcACi@D{@f@g@|@E|@HzALt@`ElMl@nDL`BQxBs@fBmG|HaAoAUi@UoCMYs@m@', 'edq@uw~@kAc@Qd@tAp@']], // KN
  ['أسيوط', 'Asyut', ['c~t@}{z@Ru@MeCj@iCUuEjFBpAYp@[b@c@xAoDjAiEb@_CbAeBv@k@pA]n@_@`BmCpCyCdAm@nKuEFnAOr@g@j@mB|@m@p@IXF`@hA|@`@h@xAxDeNrG{A|Ao@dAaAvDs@`B_GfHm@`@aJxD}@Tu@D']], // AST
  ['الأقصر', 'Luxor', ['cgq@sw~@Pe@jAb@Gr@']], // LX
];

/** Places the outlines put on the wrong side of a border: latitude, longitude, radius in km, and the right governorate. */
const CORRECTIONS: [latitude: number, longitude: number, radiusKm: number, en: string][] = [
  [30.062, 31.221, 1.2, 'Cairo'], // Zamalek
  [30.87, 29.57, 18, 'Alexandria'], // Borg El Arab
  [30.37, 30.53, 12, 'Monufia'], // Sadat City
  [30.825, 30.815, 2.5, 'Gharbia'], // Kafr El Zayat
  [25.29, 32.55, 15, 'Luxor'], // Esna
  [25.62, 32.535, 8, 'Luxor'], // Armant
  [25.72, 32.62, 12, 'Luxor'], // the west bank at Luxor
  [30.163, 31.34, 2.5, 'Cairo'], // El Marg
  [29.492, 34.888, 3, 'South Sinai'], // Taba
];

/** A position outside every outline but this close to one is still taken as in it: the coast is drawn roughly. */
const COAST_KM = 10;

function decodeOutline(text: string): [number, number][] {
  const points: [number, number][] = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;
  const next = () => {
    let shift = 0;
    let result = 0;
    let byte: number;

    do {
      byte = text.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    return result & 1 ? ~(result >> 1) : result >> 1;
  };

  while (index < text.length) {
    latitude += next();
    longitude += next();
    points.push([latitude / 1000, longitude / 1000]);
  }

  return points;
}

/** Whether a point is inside an outline, and how far it is from its edge in km. */
function measureOutline(points: [number, number][], latitude: number, longitude: number): { inside: boolean; edgeKm: number } {
  const eastKm = 111.32 * Math.cos((latitude * Math.PI) / 180);
  let inside = false;
  let edgeKm = Number.POSITIVE_INFINITY;
  let [fromLatitude, fromLongitude] = points[points.length - 1]!;

  for (const [toLatitude, toLongitude] of points) {
    if (toLatitude > latitude !== fromLatitude > latitude && longitude < ((fromLongitude - toLongitude) * (latitude - toLatitude)) / (fromLatitude - toLatitude) + toLongitude) {
      inside = !inside;
    }

    const x = (fromLongitude - longitude) * eastKm;
    const y = (fromLatitude - latitude) * 110.57;
    const dx = (toLongitude - fromLongitude) * eastKm;
    const dy = (toLatitude - fromLatitude) * 110.57;
    const along = Math.max(0, Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy || 1)));

    edgeKm = Math.min(edgeKm, Math.hypot(x + along * dx, y + along * dy));
    [fromLatitude, fromLongitude] = [toLatitude, toLongitude];
  }

  return { inside, edgeKm };
}

/**
 * The Egyptian governorate of a position, or `null` outside Egypt. `nearEgypt` says the nearest city is Egyptian,
 * which lets a position on the sea front count without taking in the towns just across a border.
 */
export function governorateAt(latitude: number, longitude: number, nearEgypt: boolean): { name: string; nameAr: string } | null {
  const corrected = CORRECTIONS.find(([lat, lon, radiusKm]) => distanceKm({ latitude, longitude }, { latitude: lat, longitude: lon }) <= radiusKm);

  if (corrected) {
    const row = GOVERNORATES.find(([, en]) => en === corrected[3])!;

    return { name: row[1], nameAr: row[0] };
  }

  let closest: { name: string; nameAr: string; edgeKm: number } | null = null;

  for (const [nameAr, name, outlines] of GOVERNORATES) {
    let within = false;

    for (const outline of outlines) {
      const { inside, edgeKm } = measureOutline(decodeOutline(outline), latitude, longitude);

      // An outline inside another one is a hole in it: Luxor lies in a hole of Qena.
      within = within !== inside;

      if (!closest || edgeKm < closest.edgeKm) {
        closest = { name, nameAr, edgeKm };
      }
    }

    if (within) {
      return { name, nameAr };
    }
  }

  return nearEgypt && closest && closest.edgeKm <= COAST_KM ? { name: closest.name, nameAr: closest.nameAr } : null;
}

/** In Egypt the place is named by its governorate; elsewhere by the nearest city, as `locationFromPosition` found it. */
function withGovernorate(place: PrayerLocation, latitude: number, longitude: number): PrayerLocation {
  const governorate = governorateAt(latitude, longitude, place.country === 'EG');

  return governorate ? { ...place, ...governorate, country: 'EG' } : place;
}

function initialLocation(): PrayerLocation | null {
  return prayerStorage.location() ?? guessFromTimeZone();
}

function position(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: GEOLOCATION_TIMEOUT_MS, maximumAge: GEOLOCATION_MAX_AGE_MS });
  });
}

function adhanKey(location: PrayerLocation, moment: PrayerMoment): string {
  return `${moment.name}@${moment.at.toISOString()}@${location.latitude},${location.longitude}`;
}

/**
 * The prayer times of the visitor's place, kept current without ticking: the state changes at the moments that
 * matter (a prayer time, the end of its announcement, midnight at the place) and when the page comes back to the
 * front. The second-by-second countdown is drawn by a component of its own.
 */
export function usePrayerTimes(adhanUrl: string | null): PrayerTimesState {
  const [location, setLocation] = useState<PrayerLocation | null>(initialLocation);
  const [preferences, setPreferences] = useState<PrayerPreferences>(() => prayerStorage.preferences());
  const [round, setRound] = useState(0);
  const [locating, setLocating] = useState(false);
  const [blockedFor, setBlockedFor] = useState<string | null>(null);
  const adhanPlaying = useSyncExternalStore(adhanPlayer.subscribe, adhanPlayer.isPlaying, adhanPlayer.isPlaying);
  const refreshed = useRef(false);

  const snapshot = useMemo<PrayerSnapshot | null>(() => {
    if (!location) {
      return null;
    }

    const now = new Date();
    const date = civilDate(location.timeZone, now);
    const today = computeDay(location, date, preferences);
    const yesterday = computeDay(location, addDays(date, -1), preferences);
    const tomorrow = computeDay(location, addDays(date, 1), preferences);
    const maghrib = today.times.maghrib;

    return {
      location,
      date,
      today,
      method: effectiveMethod(location, preferences),
      next: nextPrayer(now, today, tomorrow),
      current: currentPrayer(now, yesterday, today, ANNOUNCEMENT_MS),
      afterMaghrib: maghrib !== null && now.getTime() >= maghrib.getTime(),
    };
    // `round` is what moves the clock forward: the snapshot is taken again whenever it changes. Of the
    // preferences only the method and the afternoon rule change the times.
  }, [location, preferences.method, preferences.asr, round]);

  // Wakes up exactly at the next moment that changes what the bar shows.
  useEffect(() => {
    if (!snapshot) {
      return undefined;
    }

    const now = Date.now();
    const moments = [
      snapshot.next?.at.getTime(),
      snapshot.current ? snapshot.current.at.getTime() + ANNOUNCEMENT_MS : undefined,
      snapshot.today.times.maghrib?.getTime(),
      // Midnight at the place: the date and the six times of the new day.
      startOfDay(snapshot.location.timeZone, addDays(snapshot.date, 1)).getTime(),
    ].filter((value): value is number => value !== undefined && value > now);
    const wait = Math.min(RECHECK_MS, ...moments.map((moment) => moment - now + 50));
    const timer = window.setTimeout(() => setRound((value) => value + 1), Math.max(250, wait));

    return () => window.clearTimeout(timer);
  }, [snapshot]);

  // A page that was in the background catches up at once; a guessed place follows the zone of the device.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') {
        return;
      }

      setLocation((current) => {
        if (current && current.source !== 'guess') {
          return current;
        }

        const zone = browserTimeZone();

        return current && current.timeZone === zone ? current : (guessFromTimeZone(zone) ?? current);
      });
      setRound((value) => value + 1);
    };

    document.addEventListener('visibilitychange', onVisible);

    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  const applyLocation = useCallback((next: PrayerLocation) => {
    prayerStorage.saveLocation(next);
    setLocation(next);
  }, []);

  const locate = useCallback(async (): Promise<LocateOutcome> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return 'unsupported';
    }

    setLocating(true);

    try {
      const [found, cities] = await Promise.all([position(), loadCities()]);

      const { latitude, longitude } = found.coords;

      applyLocation(withGovernorate(locationFromPosition(cities, latitude, longitude), latitude, longitude));

      return 'found';
    } catch (error) {
      return typeof error === 'object' && error !== null && (error as GeolocationPositionError).code === 1 ? 'denied' : 'unavailable';
    } finally {
      setLocating(false);
    }
  }, [applyLocation]);

  // On arrival the browser asks the visitor once whether the site may know their position; where they allowed it,
  // the place is then kept current without asking. A refusal, and a city the visitor chose themselves, are respected.
  useEffect(() => {
    if (refreshed.current || location?.source === 'chosen' || typeof navigator === 'undefined' || !navigator.permissions?.query) {
      return;
    }

    refreshed.current = true;
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((status) => {
        if (status.state === 'granted' || (status.state === 'prompt' && location?.source !== 'device')) {
          void locate();
        }
      })
      .catch(() => undefined);
  }, [location?.source, locate]);

  const updatePreferences = useCallback((patch: Partial<PrayerPreferences>) => {
    setPreferences((current) => {
      const next = { ...current, ...patch };

      prayerStorage.savePreferences(next);

      return next;
    });
  }, []);

  const chooseCity = useCallback((city: City) => applyLocation(locationFromCity(city)), [applyLocation]);

  const current = snapshot?.current ?? null;
  const currentKey = current && location ? adhanKey(location, current) : null;

  // The sound, once for every prayer, in one tab only, and only at the time itself.
  useEffect(() => {
    if (!current || !currentKey || !preferences.adhan || preferences.muted || Date.now() - current.at.getTime() > ADHAN_START_MS) {
      return;
    }

    let cancelled = false;

    void claimAdhan(currentKey).then(async (mine) => {
      if (!mine || cancelled) {
        return;
      }

      const outcome = await adhanPlayer.play(adhanUrl);

      if (outcome === 'blocked' && !cancelled) {
        setBlockedFor(currentKey);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [current, currentKey, preferences.adhan, preferences.muted, adhanUrl]);

  // Silencing takes effect at once, also on a sound that is already playing.
  useEffect(() => {
    if (preferences.muted || !preferences.adhan) {
      adhanPlayer.stop();
    }
  }, [preferences.muted, preferences.adhan]);

  useEffect(() => () => adhanPlayer.stop(), []);

  const playAdhan = useCallback(async () => {
    const outcome = await adhanPlayer.play(adhanUrl);

    if (outcome !== 'blocked') {
      setBlockedFor(null);
    }

    return outcome;
  }, [adhanUrl]);

  const stopAdhan = useCallback(() => adhanPlayer.stop(), []);

  return {
    snapshot,
    location,
    preferences,
    locating,
    adhanBlocked: blockedFor !== null && blockedFor === currentKey,
    adhanPlaying,
    hasRecording: adhanUrl !== null,
    updatePreferences,
    chooseCity,
    locate,
    playAdhan,
    stopAdhan,
  };
}