import { distanceKm } from './locations';
import type { PrayerLocation } from './prayer.types';

/**
 * The governorates of Egypt and Saudi Arabia with their outlines, so the bar can name the governorate of a position
 * without sending the position anywhere. The file is fetched only when a visitor is located.
 *
 * Egypt: Natural Earth (public domain). Saudi Arabia: geoBoundaries, from OpenStreetMap
 * (© OpenStreetMap contributors, CC BY-SA 2.0). The outlines are simplified and written in the "encoded polyline"
 * format with three decimals.
 */
type Governorate = [ar: string, en: string, outlines: string[]];

/** Latitude, longitude, radius in km, and the name to give there. */
type Area = [latitude: number, longitude: number, radiusKm: number, ar: string, en: string];

interface Country {
  code: string;
  governorates: Governorate[];
  /** South, north, west, east: a position outside this box is not looked for in the outlines. */
  box: [number, number, number, number];
  /** Places the outlines put on the wrong side of a border. */
  corrections: Area[];
  /** Places the source left without any outline. */
  gaps: Area[];
}

const EGYPT_GOVERNORATES: Governorate[] = [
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

const SAUDI_GOVERNORATES: Governorate[] = [
  ['أبها', 'Abha', ['qva@avrAy@sAkC\\HsB{Dr@`Bt@QlBm@`AoBOB|@m@v@sBHSrBeCUsAhAKo@_@M]\\ZZeAlAu@DFz@SDyBg@]g@Yh@iBa@J[W{@dBuAoBj@o@U?vAy@jB|BbAqAjBiBbAmBw@Mw@a@r@}BBy@{@cAEGe@yBR[y@Wh@{ATcAv@gAUg@VwAcBqApASnBg@n@@l@f@BCj@bAr@ElBhHbFvAXv@pAT]ZPZo@|Bp@Z_AjASdBz@l@I\\oIv@S|@iBCoBxBYxAnAaA`CBnAt@^hBP|Ai@j@`@j@iA|H_@~@dAbGcAChBpAUjCy@La@dBQpBeBa@q@yAZcASf@u@W}@TuAKcBh@q@^{BQ_AZcBi@cALy@g@]', 'krc@cwsAVj@@f@^^pAd@\\n@n@k@@[TBR`@@h@\\z@RARi@n@@n@RbDM|@LjA`@Dm@OSf@e@e@k@GDB]QIIs@]UtA@`@Wp@EZUl@Hl@SBc@Qu@MIk@Hc@eA[HWGMo@e@_@g@@]IKB@Tq@f@XR[RgAIi@^k@JcBi@Wx@c@Xq@Ve@?aAd@', 'y|a@yrpA}Aa@u@?sA^i@O}AcBq@GuDf@k@j@W@ILc@DMJm@@{@f@o@HWTI?ITN\\j@HN^R?RX\\AHPp@IXDFIRHPINHBRJF?MTNv@KRd@CJXPZ@h@Wf@LZVN`@LSGQNGJAFL\\WF??`@d@ILWWUU@?MLABIDHRE?PJDLEBSVG?KLMNNFCE@N[L@DQ`@UPYIa@`AgA', 'ofa@mqsAGCFIWs@_@c@mAVg@f@ArALV@t@YR\\~BL@AIPIx@WXFp@p@f@FRS?iAJOBa@Qe@UR?HN@EJKKOFSIKFCMFMKAEOj@YJOGOML@QK?GIBSMG']],
  ['بقيق', 'Abqaiq', ['uxq@}|~AnAyAdEaDtC]dBRpBIrAoC~@w@gBkGuC{AxAGNmAi@wD_@cKkH{JnAs@x@{Ac@FDM_@KaC~@m@QIi@]b@g@Gi@`@AdA]DOr@v@z@cATwBGEYE\\UFPc@o@z@iBf@n@rCwBaCe@zEsEdDqD|DkAvCp@h@JhH{ErI}FhI`CA`JgAnBgBlKEdApAVAHc@Ws@bBi@']],
  ['أبو عريش', 'Abu Arish', ['wi`@cjrASdAlATf@^v@Lr@Op@i@t@K\\DZe@m@}A\\CPKXiA`AWD{@VSMg@]m@@_BHKIMJYMOEkB]a@BoAP[w@XSb@cBz@[Gg@@y@TWj@cAEiAVIg@g@@[XOGGUo@?Nf@Kf@NVf@b@VF@TnBx@@VQb@Zn@A^\\NTKh@n@AJu@FI\\F\\']],
  ['الداير', 'Ad Dair', ['_s`@sgsAx@w@s@g@?i@{@\\_@Ce@kB[UAeAOOEs@o@R{@`BGb@o@|@_@e@o@h@_A{@m@\\Qe@u@q@Uc@MDLFEFHTJ?APLMFNKNk@XDNJ@GLBLJGRHNGJJDKOA?ITSPd@?ZOTBt@K^UJ]Kq@q@YGkA`@P\\DpAIv@Q^BNTIPX`@?Ln@Xh@d@b@h@BXPj@ETw@VILg@z@UDo@`@_@h@SlA?TPXh@BGTAG}@e@AAMt@eAbASh@LTI']],
  ['الدرب', 'Ad Darb', ['cya@mvqA{@bBuAjBw@AoBn@HQw@Nq@Cw@d@f@HQfFVr@jBWdDPpCvAjA`AJp@Av@l@ZTKLc@f@]Vg@EQJDHGL[AYVe@j@QPSKCLDKIF[b@e@d@VBG[SAQv@u@x@@\\OKDKQHWJc@LATg@TMVi@x@k@CMHDVGJQd@KDOCM@TW@JMUDVM[Jo@_@aAoAIg@a@IG{DMYSBWQYLc@fAWbBo@ZI^]T{@L]GUe@a@QWRa@?aAS']],
  ['الدلم', 'Ad Dilam', ['afm@q_zAt@kBKS[Hd@w@]i@~@_@QUXOPo@eCKiDmBPaElAD^OBu@}@oA~@Kh@c@@iBd@}@tAR`BvAvBE~@lAV?HmBKu@SUqAQd@gAb@a@mCCmJq@kC{@oBIsAL{CU_D^aBh@WZgBCyAT\\rCd@T?hEi@^y@vAi@xFmAxC_@X_AvBe@bDPx@z@\\hAAhAe@x@Cj@_@~CH`By@lAgA~EcAhFf@nCChAd@']],
  ['الدرعية', 'Ad Diriyah', ['mvo@__yAnAiDjAeBrEcBdA?PKBi@]mBAqDb@DROVcAGq@HSi@{@g@iCc@m@c@NcAAe@VmBFs@v@ArALbAk@dCQF_@EYYBu@Xm@@]QgAMEo@f@B`AMRD`@{@TBLg@dBCbCXbAVNMb@_@xDB|BPp@RR']],
  ['الدوادمي', 'Ad Duwadimi', ['knp@uotAbBjCfE^`@fDa@bBaB`A~@dCfDbCdDjF`@fFdDbCf@aAi@aCf@c@jBdDvBcA`@dB`@??gElIbCxAaDlAhAjACDwC|BuGnBPdCiApCnEv@iDlCk@k@jBzAY`CdBlAwAvDeAzBcBs@eABiAwAiAmB_JaAcBf@g@CqDtMeCbCwG{@wD_Fy@e@iBiBD_ByDn@mA|EiB}CoLmJbBaBKuAiALg@iA{B[b@eBmA}BEg@yH}@cBnAy@yCu@uCaEEiAmAWiFxBqAu@{KpEyD~CiCBAf@yBX}EpEaCfFcG^aD~AeAbBuCvIfDbCbBjH_@bB`BhFfEbC']],
  ['أضم', 'Adam', ['sif@wwnAm@y@]SiCsEcATMe@s@q@aASIB?TOEa@yBKLg@JEVuAr@c@d@_@EOLS[{@Pq@pAo@X?bEj@tAi@f@m@Dm@GgBaA_@JSn@HnD\\l@nA`@Nb@d@HV\\v@Rd@x@`@L`@[t@MbAk@f@Bh@S|AgB?U~@SdAq@lAa@zCwCLPHSZKTF']],
  ['عفيف', 'Afif', ['ygo@khqAtFjCn@w@dCIjCqAfAtAD_Ar@ZVgAlCO|CPnEtBn@kCpErB`CEpBdCf@dFpBMv@dASjDsAh@`AdDjAl@d@q@t@RGuAz@CbCuNm@iNpFiA~AyBLaCpHSfIqBzAoNtI{@b@y@u@sAT}ArH{Bp@sBZeLn@_BnAHjAtDtEaDvC[SsCuAs@oGCsBiFpA_Bo@sDpBgA?aBsBbAaB{@aAJsFpFIcEgAfCu@TMqEcFvFg@KGeBiEa@T~@gCzC?v@|@`@gFp@sMhG{@E}@cDkKsAy@oAsHhDmAvAaCeB{AXj@kBmCj@w@hDqCoEeChAoBQ}BtGHhC{APmAiAyA`DbBfCcAhGbBhGbB??rNqNhG']],
  ['أحد المسارحة', 'Ahad Al Masarihah', ['mz_@casAg@QO@QZCnA\\`@DjBLNKXHLIJA~A\\l@Lf@WREz@aAVYhAQJ]Bl@|AhBGn@VJI@DFCTm@JD|@a@DBXi@S\\BLf@c@x@IFKg@DROVFRC?GIGHSJAEz@HI@c@R?APDMXCa@a@Oo@\\IBa@SBM[j@a@r@Wh@Do@qCMSgAM]c@Sk@[MB[X]@k@{@cAi@Kg@p@IIAUYNSQ']],
  ['أحد رفيدة', 'Ahad Rufaydah', ['ibb@wyrAi@NOEoAL`AuABg@IW{@?Us@UUm@GkAFaAGyANMG@SQC_AVy@`@Wf@bApFd@Nt@vAZGNDNd@B^Z?h@V}@t@Gz@lB\\l@@NQMa@?_@\\k@p@Lt@Kl@w@C}@nBNl@aAPmBYE']],
  ['الأفلاج', 'Al Aflaj', ['{al@i||ANfAmCdB{AvCZ`QmBfOd@hCxBTp@tB~JfJ[vEdC^Vt@GvDuAnBn@z@qAhBlAnB_Bv@kAzDh@nB]pJfDnBBpDdFzGa@fAkQ~@hArLpLgBrCzA`BjB{@pDlC~AuBlAvB~DfGiBt@_EcCeKtHuExGlAzIpEjKvCrN~BWhBrJnD`CcJsB_BDqBr@OrGU|KiHo@iFeD\\gFdCs@sEuAaAz@q@x@qHxDtAvBq@EgDhB{FZiFlC}F{BeGtAeHkBkOdJiH\\eB{CgFw@wFKgPaSc@mAbDkIaBuG{CSoByIcO?rR_FrGgMwCcOwGsXgC']],
  ['الأحساء', 'Al Ahsa', ['uxq@}|~Ai@tJwFHvBh@{@vMmB@kAjAaAY}AtA}DiEoD`H}DuBm@fBHvA`BTm@bE~AdDDpCq@hCjC]~Ct@u@lAXtHbAfCxAVkAtBzCnAkBdIpAjDjIuBtBpApDgBdEA`C{CvBj@bAsA~@|AfG~@vHcE~CZxBkBdFxHtBc@vCbAvCsDxD{AbT^qCiNrFaArGwDrFOxGaBtDpAbHq@`Bd@zDi@`O~AdHc@lIv@jLOrXfCbOvGfMvC~EsG?sRxIbORnBtGzCjI`BlAcDbRd@tT_R|tAfh@?svGaqAdMcZUulA|Nb@n`@ar@|N{a@YsUh]al@jA_LfKgD`@uD}MaEwFsBjCyNx@cCrByBRh@h@_DhBnBgEnC{@wBBiI`G~@^mC~BjHzJhAzPOlAyAFtCzAfBjGsCfEmJR']],
  ['العقيق', 'Al Aqiq', ['{sg@s}oAVNf@[n@^rBA`Ah@t@@~@\\b@_@fCXpA_@fBGtJTdCUj@ZfAcAJYMYD[LCP^R@Ou@F[dAi@t@V`@_@DqBWgA_@mAUSgAWO]cAWgA@yAS[[s@MaAqBa@kC@mAVo@?oBk@PgBk@}A{C@gAMOaA@mB^[IUb@gBy@WzAPvAEfAV\\CNeAbA}AW_An@bAdAn@lB_@vEpAKE^}@|@q@LaAzAwAfAa@lADz@M~@g@fA']],
  ['العرضيات', 'Al Ardiyat', ['_md@wfpA_@Y]iAQbAYLLqE`A{A|CoAk@c@Iy@Wq@[H_BYC]\\?Yi@k@AWP_@YmABe@X@OQJKe@sAPEmAyAdAk@@GPR~@_@^_@KWb@MIWTeAXQNSOu@Es@l@sAOiAa@sBB{@RJXjAb@j@|@f@\\w@`C]N`@nB`AdBDXb@Cj@e@^CDRr@f@z@Mv@JR`Ar@CCSZXNe@HJPW`AN`ASFTt@ADJ`Am@HDCVhALr@e@fC_A']],
  ['العارضة', 'Al Aridah', ['k_`@egsA_@@MKKw@KEOg@S?O`@]?AI[Ji@MEH]CJUR@JWYQVYSCAIO@@KZW_APWT_@BEd@i@l@Vp@u@BUKK[sALiAyAILB\\r@f@y@v@VJnAKSr@Lb@?p@P|An@Iw@xABd@n@?FTNFZYf@AHf@hAWbAD^q@p@Of@AZFbB{@Rc@\\Qb@Kl@RW_@YMuCe@Vc@FWKI?K']],
  ['الأسياح', 'Al Asyah', ['wuu@kevA{CtEaIvIV`B`DfDj@tAhDwBlIlKtAfC`@`CS`@^?_@z@|AhL|ChFnD}@fBz@|HiOfCa@fAjBvCeDlEh@zK}Da@gATi@|B`AvAkA`A~@XjArBgAq@qCtGcDoAeBpCkBm@cA|@wB@}AKoAiCP{TaAaAuPfEmHaYcBuMoDyHnP{FtB']],
  ['العيدابي', 'Al Aydabi', ['ko`@ezrAJg@SmAv@yAo@HQ}Ak@Va@j@_@AOL{A_@]g@]HUi@UQmA?aAb@MXAd@i@N@V^`@@p@b@CLd@t@FZKHLXELHWxADHNGh@^\\v@ZTPFJGBeARa@HNd@u@t@]RA']],
  ['البدع', 'Al Bad', ['oav@ctcAKx@[}@o@O{AaAYgA_ACq@Ta@j@YAi@w@k@EYWoAC_Bu@OD[[u@Du@f@Oo@w@C[Um@l@e@Qm@Dk@wCq@f@BOi@a@CqAgA~A{@B]M?`E_A~Bm@f@h@f@c@rANtBVTBz@b@pAUpARJtAk@pBz@r@?h@tAl@Fo@x@`@|@GTbCz@`Bm@fAJjBY|BrAzEnAdD|AGWX\\XKFPp@NPId@h@DQNPVY@ZYDDTdAf@AVRPPC@Rv@LJM]]HYbAJ`@SCOTBEJ\\SK[Q?JKy@GKi@q@f@i@u@c@GNo@]Ef@]RLPqA@JVEIXT?Ca@n@f@EaAU`@QWKR@OYLPWSCR@B_@]OMg@DMZBPd@ZDAYi@c@]DHUO@EWHc@Xr@f@CHQQ[F_Ci@gANn@QMAcAUc@n@s@K@FS[DW\\FNSGZu@oDgCOS']],
  ['البدائع', 'Al Badai', ['q`q@cytAIZw@k@k@bAeAXoAjAe@LW^sAkAgAb@s@]Od@cCBILGKg@RCn@a@FCLSCORIIq@p@a@Qk@@sAyCa@hACdBLRf@OtAd@Er@l@CRLD~A`@DXW~@Tp@tAr@W`B[r@j@hC]NJEZ`AFLICq@dEaDH@Bb@?rBvAmAHh@TEFcAjByCr@o@Ca@l@vA`@[AQWcB_AeAcA_@cAu@_@AY[']],
  ['الباحة', 'Al Bahah', ['uaf@ufpAEpBa@^u@Wc@^a@HGZNt@SAQ_@MB@TGDLXKXS\\s@d@AXj@h@h@QTc@f@Kd@Wr@If@JTGHSXDRG?YROVw@VFl@z@p@aADc@g@_@cAK[Qq@_Aa@I']],
  ['البرك', 'Al Birk', ['myb@wppA@Wk@g@m@?wAWm@a@WFa@`@_@BMPg@HSn@UCk@ZE|APDRj@CPyATk@xC^fA|ApA\\fBx@v@X?HKPRZCGIKHEGHc@b@LLQ?HTMd@@MIVMTCNZxAUh@Mb@g@LBAIHPZ?JOCDMWHGDHBOHAESZRDOIBBKQEZC?Jf@d@XALQEC@HGM@NEIg@CJSKCVCFUR?FMTF@LR?KQ\\e@TCPQAXHFFs@ND`@[@LL@BKfAGFECIFBHIBU@Jb@ACWJUQa@}@_@q@Xc@KY{@w@JUO?L_@e@QHSIGHYE_@HQ?IQc@?MWS?O_@s@QGU']],
  ['البكيرية', 'Al Bukayriyah', ['mfs@anrAtFfFlA`@@iA|D{AVnCpAaBL_Bh@Cd@ZvC{CPu@QYRs@CmEz@aAm@}@_BmGnA_F_@o@uA]PuA]uFt@c@@\\fAdBzBNKh@XLtDcC@i@s@g@`@gBM{Aj@IbAgEnAcAaAI?y@oA_@g@NMS{B~@e@g@m@Vw@Qa@b@qAH_Ax@KvAf@`Ag@jEDjAmApDc@LOWPlA_@`Fo@FCUaAd@Yn@Ww@a@|BmBrDfC|CNjAo@Hu@z@_DhBp@bBwAN_Bl@i@v@']],
  ['الغاط', 'Al Ghat', ['edq@gnvAIa@UYwBiAq@o@K_@g@g@@SVUkB?}@]L{@hA}A?UgBoAkBgE[JYb@s@j@s@CQWUESXALi@EmAJ_An@kBL~@jDKbA@p@_@|@t@fAVfBTT`@tDGvB}@~@hAf@l@B~EeDNjCLb@vNyJ']],
  ['الغزالة', 'Al Ghazalah', ['gvs@mynAbAj@nAQ`BNnD|AAkAVy@fA_ApB[r@lAt@gBbAUnBtAB~DPb@z@AVWb@yCm@gDQc@QJE}AoDyA@gBi@FKcAk@}@Q_Cp@{C|BcCPcAx@wG[]ZeDc@_AB}AbAsBk@L_BmAu@yBAoAi@m@mAByBdAaB{@{Ax@uANDxAl@l@rAZf@bApAxDk@n@l@l@?xA{AVg@b@e@vC_Dj@m@d@MbCeBJ_@YYn@iAeBG`AYRi@OUrAl@T@jATCElB]nA^vHTP^bC`An@@vB']],
  ['الحائط', 'Al Hait', ['mur@qynA[xCsAXUcFoBuAcATu@fBs@mAqBZgA~@UdCxARx@p@h@~BAf@iB~Bb@tBQfC~Ab@`BwAzHcCCj@mAhBApB{@zFjBhFtHEdD|BT_@f@h@PrAm@fFx@pAQfAjBc@jBwAlFn@xAIZe@lBl@jAe@lCn@fBiA`Gf@dBQpDn@`A_@lAvAn@S_@o@HuCdAqAcAqCFsCnCg@BaBbAmAc@M{Ap@q@c@GgBl@G|A{DqBY{AhAm@cAoAS@aAjAwCu@kH}Ao@y@DmBsBOu@q@DR{@U}AjCuFM{B~@wEsEbAiEg@mAPmAjCsEJuFrEwAh@qDtGeCu@uEnCkCLiCuA']],
  ['الحجرة', 'Al Hajrah', ['}ye@m~nAUC_@]uAMa@i@k@Sm@R[Ek@g@@WUC_@JTe@GYM@i@_@m@w@?_@KQOmA]e@s@yAEA[l@HVg@Zq@_AM\\u@c@@ZIJHPa@tAkAm@?j@GF_AF[GIN`@z@Wh@`@xBND?UHC`ARr@p@Ld@bAUhCrE\\Rz@dAX?LWAYFCRZxAD`B_@pAcAjAPPaAP]^E']],
  ['الحريق', 'Al Hariq', ['afm@q_zAOh@r@]JHu@xB_Ev@PXqA\\eBzBeAl@o@CA~BjBnFP`FdCW~@cBlBV|@]DrAwApAJnAmEn@Mv@TATd@|Ej@\\^vIo@zBzChDvBF|@k@~AVFjAc@b@XGlAR\\xE^PfAr@HhDoBU{Cy@eDDqBfA]tBb@pD}@_GkJkE}Dm@EKx@dAhHYPeC?gCi@sC{FkB[{@{ACm@bAgA`B{@Ni@M_CsBqASeAVWvBSLe@OaBeCeFwD}BgEo@k@~@PT_A^\\h@e@v@ZIJR']],
  ['الحرجة', 'Al Harjah', ['_tb@ertA]v@qAFQ^Ct@s@dAEt@^j@RBXGJHVUnAAHb@f@?n@`@V?D`@ZNQj@D`AT`@|@NTXFPK\\j@hB_@Ek@NoA@GhA~@`Ab@CBPVNrAPz@f@fAlAlAp@d@vAn@m@TiA\\[x@Oj@l@dA@REn@u@~@CT\\z@QTFDc@UUBm@Se@F}@IOi@[sA[CS[PBX]AWKDq@s@Ek@WMg@LO`@YnA]MUcAc@e@o@AS\\e@[BA]k@RmAmBURSS[CwAmAyAp@iAu@uAQeAgA?c@e@?]RYTE`@c@KWk@PwA']],
  ['الحرث', 'Al Harth', ['mz_@casAfAQRPXOD]ZAl@UAs@W_@BK_@y@DwAHEFJCp@ZHn@a@r@Cr@]Dq@JEAOo@AEPKMs@J@b@QCi@e@KLQCH[EOLOSe@O^]JGKIL_@]S\\Cd@}@V]j@Fd@c@FYn@g@LYf@?JJHGVWb@tCd@XL']],
  ['الحناكية', 'Al Hinakiyah', ['{zp@itoAlAvAiApGJ`CkCtF@xCp@E|BhDbDz@h@xGmAxEnARl@bAzAiApBX}AzDm@Ff@dCpC]cAlAC`BoCf@GrCp@zBZT|DkAVcCbBZlBaAhBLxAt@YvJTz@xAT^{EeAcFVeAdAGxCS|@aA|Du@dDyB_AkEt@mDvMm@pA}BtGsC|Gk@u@_CPeEsD_HfBeC^mE`AkBcAeBuBMoF_GgA{DeC{A?}BeBkBbAgABkBaA}Bj@eBOaB`Aw@s@}@|@Wa@_AyBsCeCHo@v@uFkCmIbBuOjGcCdE`@jF^Aa@hFgEhFkIfF']],
  ['العيص', 'Al Is', ['upo@ihiATk@rAYGmBeAi@p@?v@_Ag@eDT@Fi@f@l@bAiADqC^y@}@mBe@QTcBa@QCoB^gBMiC|@Y[c@zAmDOk@WX{@@oC_ASfBmA\\Ml@Sa@_Ab@}@QI`@kCFw@h@O[sAMk@oAs@?c@PKd@oETq@rB{Ex@]kEc@Pe@sAcA?yA_A_CJm@gAiD`AaCFi@XWYgBmFsBo@k@`@q@|AQbF`@bBc@dHa@h@fDrAN~@dCrA~AvChAA`Ah@e@t@j@BkAx@qBbDfA`DDnBa@Y[HNfDb@RWn@l@xBfAKE`CXdArAq@d@@Xt@|@Ll@|CbBh@`CgBfAP~@iBr@AVh@pCBV\\`EmB\\{AxEnAx@g@tA{Bl@h@hAWdBgA@iAi@o@']],
  ['الجبيل', 'Jubail', ['ctr@kz_ByNaJmA]o@XIqDwBtBs@uDe@vAo@a@l@`@k@~BOZWSNTwAdCYINNYTQ[Hl@OPw@?BYg@e@`@^e@IRp@Y@X`@cA^BZs@oBLKUIR@@YWM\\Aw@@jAhDSc@Bj@g@M^RyAc@xAb@{@Cx@Rc@b@kB^k@a@mAG\\m@hACiA@_@n@sAUeAu@dAt@hCb@`@t@q@v@Mk@iAJQx@ZD_B\\g@MJZQDs@a@Sq@XcAXIJf@^Q]ULOZRi@q@YsA?S^QCeBw@pFq@`ACf@TrAb@ZxAb@b@KHW[Rc@g@ME^P`@Oz@f@Cc@^]ME~@cAbAjAr@M`@e@JNc@nAVf@ZIXp@u@?e@YMZh@b@v@U@NoApBk@_@Xm@g@D{@]^Zm@?RbAl@Cv@\\qA~@a@Sa@ZcAY{@Z{AKa@bASElA~ABl@c@@]m@q@LKUTKq@i@i@l@@\\n@CTx@i@DP\\o@v@FhAcAg@`@i@q@c@n@[m@e@b@m@e@c@^_@y@m@`@Q`@NS_@V?aBLWx@sAb@KdAiABj@HQb@PAFVk@C[q@PhA`@A?ZTe@?j@Q?ZFChBe@z@xBvGv@`@rHwB~Dc@dG@rDX~CnBjKaGbC}@|FiIzEsIKiH']],
  ['الجموم', 'Al Jumum', ['m_k@cpmAtCw@SfDxA|@r@GdApArBsAr@b@|BDnAbBN`CjAvC~@o@rBhCtAcBp@LnAe@r@Lz@|@FpBaAbCCbGj@nCqCpNYHkAcA_G`BSj@bBrClBoAnAd@bF^|B}@hEYzBTEwAs@iBc@IKcApEDdBwGlBiAtAwDaD}Cm@CQgAlBiAIoAqAk@gAdCWAj@yDGmAg@cARk@kC`A}@i@}@oC?uFmA{AWcAwAkA]eAx@mBb@{Do@wArAyEwAbAcANG`A}Az@kB[S_@mCrFqAOQ`AqCPKyBYe@y@^{Ac@y@|A`@x@BnE}ABOz@yBEuAs@eE`B']],
  ['الكامل', 'Al Kamil', ['cok@g_mA^b@Z@Pp@|A|@pBLfA|B`ALnA?ZK|AtA`@t@P`Bb@X^ETw@~@?|CtAFb@l@d@PdAd@l@G`ATHb@S_@cASmCFa@VGXpAb@DjD}AR[K_@s@S_@m@LuAe@{EPSd@@R_@_@k@Gs@y@gAWwCoAcB}BE]a@UASZ_Bv@eAqAs@FSWg@GG[UAFiAKg@PODe@k@DiBp@G\\Pb@WJi@p@}@Ci@][EQHF\\G^s@a@eAPu@v@Bz@{@Cq@bAP`@CjAR`@[Z']],
  ['الخفجي', 'Al Khafji', ['}st@ip~Aw@a@yBwGAdAoAx@k@rA~@tBXJa@a@b@K\\r@eABw@c@Id@bAj@[~@c@Of@m@_Ap@Ye@XQ_AQXlA}@Qa@Vp@b@yBR~@XBd@_Cq@uA?[i@nA?lAn@[_A}ACGWn@c@v@v@Ae@tAb@kAwAg@X{@e@o@PgAxB}@?Ex@_BzAy@?c@oAt@lAGk@m@k@O~Ao@~CkBrAi@L?e@In@gB@u@SI]kDzDgBt@cDq@Fh@r@ZFbAc@YVJEy@y@o@g@z@mBAoAlCRjl@e@I_FnE_BXNThES~@yBjAUJg@LRLa@f@@H_@TV|AKl@s@dBt@`DtDdGbBVmCrCM`Bm@xFlA|AAi@cJHg@pAO^w@DgCqAO|BkCMmGeIE?yCvAcBAyAnACBuEvByGlDgEzA{@b@yAa@qA']],
  ['الخرج', 'Al Kharj', ['g{n@_f|AAxBrA^bAMd@vBg@lAiD`DDxOr@p@fCU~@tBlARnAlAFnElA`AjB{@G`BbBwB?iEe@U]sC`EQxBeA~C_@~IPjCz@zNt@fEwHxEfAzAYe@eDx@uCFyFj@{Ae@eF\\_BS{FzAwCvCcCYi@sHm@oJ^aO_BmCJm@\\aBe@kBDwDj@uDqAuCRcClAsFNsGvDsF`AxAvD']],
  ['الخبر', 'Khobar', ['air@waaBcAO?KCFaAJ?SIFq@OEBTd@CTN`@WRrBAZ\\V]bAa@R?x@n@KhBtAAr@XJbAf@K@YdAi@GEDEHBGDRKNF^CCQFAGCFEIOHHBINA@FBOCRDAGJV?Qo@SAATCS]JEIAFKAc@S]Ba@KEJKC@OMCDEIB@RgAKFGIG`@_@XPEOe@[S[CJ?MCJCIAJAMCFCGq@@@SDGBDIQMD?JLFIXCM?JCI?JCKAHAIAJCKGD?K']],
  ['الخرمة', 'Al Khurmah', ['_yj@ersARrCwCZ{D~C}@]g@uCyA?e@tA[dLk@fB}GtB|B|@bDkAtBfBnFxAzBAZb@jMPnDdL}AbCPlL~G|KhAlA`AHOlGtAoA`Dp@l@tA?nCt@xC|Cg@tCThB{@xA~@dBjCKh@`At@CkC~@qCJeE|ALqA_KpAyBMyAb@g@DuC[{Bk@g@Ve@eCgHGmF_@KyBjA}Dd@qF{KMkAdEoHp@mCwAeFmPcLq@Fi@c@kCe@oB\\wFrCqA}Ai@yB{@tA']],
  ['الليث', 'Al Lith', ['mue@eaoAwDrBc@~AkAQoBpAgCPi@a@St@wACe@^MQ{CvCsEfB}A|BqAN{CtAgAgAuEaC]m@G_C{Ai@gAdAMtC{@dD@bAdA`@Tt@}A@{By@_BvASxFtAd@Nv@uBAKh@e@WCg@m@~@Px@`Aa@j@Pi@`At@dB]TBrDh@hB^Bn@fABfAbATXdCYl@bEdEAp@jAPP`ApBp@^jCm@|BdATEU`Ag@Km@~@[q@`Ab@D`Aw@a@BF]`@TX}@~CiAvGwJdA{Cg@JUz@Us@hAuBXJ]i@]BKmB\\}ApA[pAuAAeC`AH?i@tBcA|@qEnAmApBkE|Ag@j@^ZiAvB[VaAhAWdA{AUI[x@k@LP{@]wB`CqBpAS]_Dw@_C_BuA', 'enf@uimAjAgCJi@SLMh@_A~A_@jA[|BY^?Np@_A@wA']],
  ['المدينة المنورة', 'Madinah', ['}op@a_mAhB|@nDKjFbIxJnDkHhUgAp@cC`HBjFgQPeA_BOlCz@lBY~Fh@pAb@QVjE`Fy@p@sBnEUn@w@r@?j@nAbBh@v@i@jCGHa@|@P~@c@R`@Lm@lA]RgBjE|@j@_A\\FBo@zF~Aj@YF`An@MRaCx@uAAuBhAGj@u@tAv@v@`B\\eB~@KdDsD~Do@YcBcBq@n@oA|C^`C{AvBl@vBw@h@d@]bBnBR[wCb@aBiCmAbB[O{@pAcBsBiAz@sCm@Eu@sAy@Nx@uBs@T{@gBN_Ci@qAEwEzAi@p@n@^aBp@tA`@cBzC?BgCh@OtD~ADlBzAj@x@yCnBg@G{BiBiCm@wDaAlBgB_FyBUMuCeBVwCgAw@|@k@eEiCmBIcE}EcD}Gj@}@|@wEtAqA|BwMl@u@lD~@jEeDxB}Dt@}@`AkFh@x@tH_@`EyAUU{@XwJsCeA}CbAcB[WbCgEjAkA~A']],
  ['مهد الذهب', 'Al Mahd', ['mzn@afqAzCrE}@Lr@fAaAv@N`Bk@dB`A|BCjBcAfAdBjB?|BdCzAfAzDnF~FtBLbAdBaAjB_@lEgBdCrD~GKdFn@~A|EbDHbEhClBj@dEv@}@vCfAdBWLtCxBTfB~E`AmBbBzFdBgB`AmDf@Zh@pE`ATNfBzAHtAuAbCIbDwA|FbEv@Nz@k@\\dBt@w@j@rAZeBf@IP`B`Aa@t@xCn@iAa@iCp@iAz@BC{@~@}@nBTPgArBl@pAcARyHeBq@QgBeCuE`@iBfBcAG}Au@kDaAiA_MqBk@mDl@wFyCiB}@NwBkBUgAp@cCmBiCGiE}@}AuCvDkDo@P~AgGo@}Aj@mHsA{AuAgAgDTy@aAkDZaCkCN}AeErAi@RkDw@eAqBLg@eFqBeCaCDqEsBo@jCoEuB}CQmCNWfAs@[E~@gAuA']],
  ['المجاردة', 'Al Majardah', ['sed@uepAd@B@WXOL{A[KV[Ua@^_@AWRQASMK`@SBYQ]WFMa@w@[S@EWN}@GG{@Ic@r@Yc@Hk@YSDg@Y]AYb@Eb@]X_BHDI^HLA`@`@dAPO`@EX]\\Ej@Rn@QAKNC\\w@b@]OQa@MM_@]UDUg@YgA@[b@u@?g@SeBQY[[GLL@TWDOYMCD^Y?Yf@Bl@oA?m@WsAJFLYDe@`B@XKBe@IEMQACf@Hd@rAQJd@PKANRUPClAC^XVQj@@NJH\\]?B\\b@NRCf@LZIVp@Hx@j@b@KJaARSXU?e@T{@jAIh@Bx@QxABb@XMF{@HG\\hATT\\FDJVEbARVP^M']],
  ['المجمعة', 'Al Majmaah', ['s}t@qsvApBgFtMnD`YbBg@x@dF{BbTuEbBaC~P}AlE}AzA`@hB{AjBfEfBnAmAvD~CT|FqCfBuEmBaFZqBx@}@rGiBJmB_A_FtEqACaE~@kCcBg@wAtBsA`@Ua@XoJu@eAReBuCiGbBuCIw@}DWiBr@m@bE{CbEgDmC`@c@q@eAyAYsBx@aBqBPiJp@iAgA_CO_Dz@}Cw@SoAjBmGm@a@h@}Ai@gCVwBs@{BtDcEmFsBAkIlT|@j@yB~BkAR|CbHaA\\gIjNoB`BcDvJyBeAgA~@`@bFu@nJcChDeDpAoCEcAdAwDYuCfAeAxA']],
  ['المندق', 'Al Mandaq', ['iuf@_loAjAl@`@uAIQHKA[t@b@L]p@~@\\OHKIWZm@Ai@PUn@CJYVJhB_@d@m@^KHa@UGm@FTTCF]SqA??Hy@Ls@KIMi@|@K`@m@b@g@Q]?qBbAYEYZS?YPqCFSR@F^@XSHFRGp@`@d@Dl@EBf@']],
  ['المذنب', 'Al Midhnab', ['q`q@cytAV_@XZ^@bAt@bA^~@dAPjAZ]f@Jn@fA@h@b@?b@c@^n@b@w@VR?kLgEcCaBiFXuAw@WaA~@cAd@_BBD^_B_@e@q@D_BO[JOB{@]i@^c@?c@`As@?c@ZMT]sAq@c@g@[AwAf@OY_AlAm@cAoAf@o@UKj@e@KSDe@p@IrAUT[@QtDLn@^f@BjBTj@q@xAJ`AZEPXJO~@NlA{ApA?@KvAQRWvA_@NS^\\z@LNdAn@z@OvDk@j@']],
  ['المخواة', 'Al Mukhwah', ['sce@qroAUKQu@}@mAo@YyB[q@WaAeBe@a@H]i@u@LWWICMZATQRNKL@TXJ\\Wm@aEg@Og@o@eAl@Wh@@bA`@~@Sh@aDBEb@q@`Am@{@WGWv@SN?Xb@n@@p@r@l@@j@N`@f@\\^?Md@\\NCVNVr@HTKz@Lj@SRHlAERLRCDJp@@LTJpAsA|@eAfA]|Bi@}@cB^[VXz@LGv@DjBlATAn@u@P_AZ[^kAv@iANqATO^Fp@p@d@Hd@dBTDF`@NBVSDQa@aACg@LOQc@T_AOk@']],
  ['المزاحمية', 'Al Muzahimiyah', ['{on@_czA_AdAWC_@c@@pCkAhC_Gnj@dA^ZERVLEBeAn@Xh@GR]?w@`@WQcBz@k@Qe@HOj@SrEz@S^LBhBU`FCtAb@z@ExAv@vARn@}@lAg@h@m@xBs@Lw@lEo@KoAdAw@PYEc@?o@}@\\mBWSv@k@j@eCVQaFkBoF@_Cn@BdAm@dB{BpA]QY~Dw@r@cC}@\\F}@eBaAoCBiFg@_FbAmAfAaBx@_DIk@^y@Bq@b@aBB{@]Qc@']],
  ['النعيرية', 'An Nuayriyah', ['_as@yz~AoO~HsE_CeKKsNzC_C~AkFxD`@pAc@xAiGbGwBxGCtEoAB@xAwAbB?xCbL@rBcAfPHd@dJ}@zDbFu@dJRtE~BfBa@~AT`Du@dAsA~Gi@bDdExNfD`@sA}CsAlAqByAWMqAu@u@WaIr@aA_Du@kC\\p@iCEqC_BeD^c@L_DgBa@^oDrAnArB`@nDaH|DhE|AuA`AXjAkAlBAz@wMwBi@|BQ`B`@VYj@kDCsEqB{CcBh@LvA}AoAmKDoBfB']],
  ['القرى', 'Al Qara', ['utg@_|oACVZv@Bb@x@|@h@LrDSB`@b@@\\Vd@DAPJFhCPZIRf@\\?p@t@NMF\\d@j@zCOl@QX[XDpBcAdAPl@c@t@_BVOKYT[v@ANKs@w@@Yk@[eCTsDS}F?}Bd@gCYc@^_A]u@AaAi@[C[LMMm@Do@_@g@ZWOQN']],
  ['القطيف', 'Qatif', ['qcs@wd`Bv@HdBcCfAc@^w@p@q@`@y@~@f@Y_A|@wBp@i@M}AO[KC?FGO@HI@DF]JAJc@^AKq@H@Le@RNOCGEHAEGT]?\\OAKVEH}AGAHCGA@FCLM@i@YUDSR[GPFC\\NV?j@L@BLT?UFOIaANIL[GYWRTQCCHF^M?EKBXSA]j@e@Ym@M]LWE_@~B?|DFhBVAVWNPXDJGVL']],
  ['القنفذة', 'Al Qunfudhah', ['}be@qapASNV^Wd@b@Ah@dAErEbAv@`@vA_BDoAc@R~AQrB^zBg@NcAmCwBcAkDrIo@t@k@EuAeAeA@j@|A~@FbB|Al@|Ab@xDxD@g@`@TNvBeDXyBjAqAtC\\tB[VP~@uB~@In@w@r@KpAT~Aa@J_@j@?OSRH\\g@X{BbBMzAd@jAb@`@c@nBWl@{@RiBjGhAjBmAh@BF_@r@Bt@gAIqAn@_AoDs@yAoMwCdAa@aA}@lAwBZ[|@gBv@Ir@{@Sa@jBuB}BF{CsAPmCo@kFnCiAME]aAl@{@IGUaARaAOk@p@[YBR']],
  ['القريات', 'Al Qurayyat', ['a_}@aeiAfNd|@n}@}|@nItSvS~Hp@vGlCeBy@gCkB}Aw@iDgJwDyAoA}IyPuC_AsEfBuCc@[wBr@oJ}A}FuEbHiBrAPdAyCKwA`@sAi@aCLeCgAGuAcA_AyACa@fBcA^wFJyBf@oArE{CzFgCH{@o@u@j@']],
  ['القويعية', 'Al Quwayiyah', ['{_o@_gwArEg@hDtGvCp@mA|@|@bBf@xH|BDdBlAZc@z@bDtAhAlJo@`As@fAv@tBpK}EzAg@`CvAdChBEd@hB~Ex@x@dEaChGuMdCBpDg@f@nDbMvAhAChAlBtCjKrA|@bDz@DrMiGfFq@}@yAfC{CU_AhE`@n@pBbFwFLpE|B}CHbErFqFbDn@rBcA?`BqBfAn@rDqA~ApAhE`Cl@bCW`C`A`D_CjCxEpCwBpJ_Bl@kDjCg@k@}Al@mGeBwXv@sGq@aBjA}BQ}FwOY_GiCyAdBcCBcC|JyAzAmImCeCcJqA}@cNpCgIsEtB_AbAd@tCaHfBcBlAuIq@eCq@MwAtDaCx@eGaGuKeBiIlAa@mC}D_@MiA`AL`@sAgFwEDaCjA_EbI_DHmCqHaDkJsJ_DqAcEc@yG^Dc@yFo@}AzHyAQQjAuBq@wCrC`@lEyAnAdAdCsAzCJjApD{BfBF|AcA~@\\`@jCeFhF']],
  ['الطائف', 'Taif', ['agm@_mpA[`CfApHfCpDrBp@~Od@Q_BjDn@tCwD|@|AFhElBhC[jEnIdEm@vFj@lD~LpB`AhA|@hGgBbAa@hBvC|HdBp@WzDdEaBnEx@N{@|ACe@iGx@}AtCBd@~CpCQPaApANlCsF~Bz@~FqEsApF~B`AL`CvFXPhAtAN|Bo@Lv@}@L|@Xm@vC`BjBt@mAfCJj@mAbAd@bAu@dAxAbCa@^dB~COI{ArBOvEbCXy@u@eBh@aAmBNSgAp@q@Vv@pC_@eB}ARmEkDSEiAgBcAl@e@[oBaEyB`Au@NsDdBR|AyCbBLdD{Aq@uAhAaAiBkAMwD_HkAsJRsCmAc@{A}FE{HnE[q@gAP\\uAyAq@uAnAk@aH`DkBiCaFkDmAbAyHqAoJsDaAoAtAHsGkCwA_H}KQmL|AcCoDeLcRs@oFyAuBgBcDjAyCk@N~EuJvAoA~MgIpBqHRM`C_BxBqFhAl@hN']],
  ['العديد', 'Al Udayd', ['iwd@{pdBvSGm}@kzD_|Buh@ik@r[xCnCeRv~CgiA||@_G@FlBuCpDhArDIzCyGcBeE_EkAcDq@v@`@p@_AD[|Ax@W~EfEZlLmChIuKrFZhBwG|@w@`BwGjC}@v@jAKUp@uGD_BdAiCOoElAyE~EPd@vDiA}GrFxNy@rBkC`EvFtD|MfDa@~KgK`l@kArUi]za@X`r@}Nc@o`@tlA}NbZT']],
  ['العلا', 'Al Ula', ['yfq@_{hAk@_ADaCgAJm@yBVo@c@SOgD|@NEoBgAaD|D}Ek@Cd@u@aAi@iA@_BwCeCsAO_AgDsAkCpF}@Dq@wB]hC{@Xc@eAFaBoBkDK}EkB{C_@gC{EkDYz@gBVcBvA{BHsACy@eAaFwBcBnClCfGo@zBaBlBvAd@}AbBHhAr@l@}A~@{@U_@t@{BR{@dEqEnDcBxDs@vA`C`GyBbAkB_@cBl@gGV}AtBhBjEuBbExBg@fE|@^z@bBv@d@rA~Av@pDwBfCUhEh@pC`F~D`B{B`De@jBvBlAPtF`@l@f@q@fCz@v@[|At@t@g@Df@b@A~BmF`AXxAe@Vd@fB?z@gBo@i@SkBn@cAbAjBz@LtA_DbE_AnAaEdFeCHh@rCdAvAyC~@m@CiDr@sA[Yr@aB']],
  ['العويقيلة', 'Al Uwayqilah', ['}{w@kxpAwCkGgCqJkAgAm@qBoEyEkC{A_Lo@eC`BiGW_@z@e@Mc@b@m@]a@d@kC_OyHgDoBCeE}GcB_@aAmDw`@ln@bCN\\r@J`IYpAVd@hDtA`De@\\bBrGv@VhGtF|GdB?|BsD[gDvHqGjC_Ep@In@`A|@~GlBpB|B`@XnGdBf@`AtAz@~E`@F~@cAdCb@bHi@Na@k@g@WcBfE@nFgCl@eA~DRxAaAz@j@z@eD']],
  ['الوجه', 'Al Wajh', ['}lq@olhA_B|CsCeAIi@{@z@_D`AyAhEcE~@uA~C{@McAkBo@bARjBn@h@{@fBgB?We@yAd@]a@c@F{CrFMk@u@f@}Au@w@ZgC{@w@h@c@{GwBmAd@kBzBaD_EaBqCaFiEi@gCToCxBa@A_Bw@e@sAcBw@_@{@gE}@yBf@`@f@k@`DlAxAGxCzA`BQ|Bj@t@mChAsA_@dAvAYfA\\lBw@tAjA~D{@l@Jh@b@t@Vk@b@|At@b@n@tE~B]q@jFh@K?hAt@t@l@oCtBm@rDp@n@bAHu@vBH?jAc@k@]Li@hBb@~AtB`AqBpFfBRpGvCDjBp@zA]jCvA|DrCaAh@}AdBy@p@gB|@i@@VxEoCpHcCtFuDzE_AlB{CFyCt@mBhBInB^lCbBq@aBCcIs@oAAeDxDwJQiDj@sAGc@i@LM[?qC`Bc@p@mB_@sD']],
  ['النبهانية', 'An Nabhaniyah', ['ivq@e{rAL`Cm@fBp@xAMr@b@xAdA\\z@a@lBG^e@rDbBh@hCtAw@v@vDSfCnBvBV|@e@x@kC?w@TIh@|AhCrAVlAeAhBZM~CeAjBlAhJOv@bBnFhByEvCmDFq@lAm@_Bc@iAiAz@sHf@cAZWvAHfGzKb@JhA_@b@oAg@{@R{BcAqA@c@@cE{Br@_@yAcBTaB_@{B\\c@sAJqBp@Ij@mA`BKtAl@hBKJuBs@wANe@e@eANc@`@EEqB~@o@k@iC~@mCc@gB^m@oCi@Y{@kBc@uCiB_TaFPp@e@`@{AMs@x@}A}AeAfBoBz@M`AhBfB_B~CmAP']],
  ['النماص', 'An Namas', ['q`e@sgqAJTN@BPMXJT`AlAt@^Rv@z@RT[A^PZBOTh@d@aBXEGMrAKl@VnA?Cm@Xg@X?E_@LBNXVEOc@ZFd@`@XC~@Nf@Rt@?Zc@p@@a@cAc@[ESb@w@@_@]m@Ku@i@[Sq@a@]}@K_@[GiA_@qBeAiBMiADyAOe@{@]gADqEn@m@A]][?_@VoAMSJ{@ED`A_@D?NjCdCIl@J\\PCXYNJEVw@h@@XRHf@IVTt@i@Qd@nA^LNUB@HEDEIEJVv@MZDj@M`@gB|AiBb@MT']],
  ['الرس', 'Ar Rass', ['ewp@}qtAFh@a@Zm@wAB`@s@n@kBxCMfAO@Ii@wAlAMyCeE`DBp@MH{@C?_@YM_C^s@k@kBXi@X?lBz@hAiAvDDtBv@SDj@t@{@VN~A_AT|@rCjBNDfAk@dAl@nBBr@sBn@q@hCmAb@a@jBQdB?aA\\k@dB]\\Nd@GX\\l@xAF`Ac@XPRs@I{@Lu@m@e@ZWl@CF]hFBo@cB`BaA`@cBa@gDaA_@eC?cBcB?g@WSc@v@_@o@c@b@c@?Ai@w@qA_@A']],
  ['الرين', 'Ar Rayn', ['k~j@cxwAo@`BmCXqBfAwB_EhBa@Ja@mCiBz@qDaBkByA[s@}@wLdBoEtB_@wAyE_@[cCwBXj@_BG}@iDwBqBwCaJj@]_@}Ek@e@g@_Cv@yDxChIjH`@fApH`DVjAa@`AyFzBiBtAq@nGtChBpAlB@x@c@Xu@a@KRLhA|D^AdBb@f@hF_AzDGxH~AdG`G`Cy@vAuDp@Lp@dCmAtIgBbBuC`HcAe@uB~@fIrEbNqCpA|@`AbGbA~AlIlCxA{AbC}JbCCxAeBvE~Ar@qBuAwKmD{@}@oDYkFrAeAkBa@i@gCr@wBfBC}@iCIiEuBoD']],
  ['الريث', 'Ar Rayth', ['{fa@qprAKSHM?_@e@{@b@[ZDW]Aw@L]IK]Ei@VSUf@_ACo@JaAVGYi@Mo@a@?URQB?XO??Nm@d@SHm@GW`@Df@S?ILOCWRM?@RWAB`@Vl@G^OVg@Ga@Po@DY\\HN\\LMx@XPBh@JFMxAMF?Nb@\\t@PENh@Z|@JRKTb@T?BRT?JNJYIA@GLMAMh@UBLJ?x@YFYA_@z@k@^?^j@AUg@s@']],
  ['عرعر', 'Arar', ['wq{@omqAwDbGiOhg@}b@f_AyAtOrD`@j@xAtAaApG^KtCdAfDlAvAfBTNnAxDtA`CfH|EfErOmLlBu@jCNl@q@e@qC|GqMQcEaDgCl@kHlCyLkAmQt@kHxDaApC\\vB{@eCwEa@uJrASIaDvAkGiBmBOiG{Gw@]cBaDd@iDuAIyL]s@']],
  ['السليمي', 'As Sulaymi', ['k~q@w`qAs@lDg@h@gBMy@]g@X\\Hm@d@yA?P|BYRuGm@eC~Am@|@YrCb@~@[dDZ\\y@vGQbA}BbCq@zCP~Bj@|@JbAV?PGJ~B`D`AD|APKPb@x@rEhCtAjCMvBcB|Ak@dCt@XiAvCkEvAi@tFsErEKlAkClAQhEf@rEcAJ_AmAwAeDe@mFmGTcFuAa@i@cFaEv@v@}C@iAcAoC{BqAaBc@_AeC']],
  ['السليل', 'As Sulayyil', ['}bh@oo|Al@z@IxL|@fHzCfF]dBeJhHjBjOuAdHzBdGmC|FeCdNDfDwBp@yDuAy@pH{@p@tA`Ar@rElKcDn@hF}KhHgId@EpBrB~AaCbJxBr@GpC~EjJ~FtDt@oBnB_AdAxAlBWf@zAhF}BrD{DjDr@tCsAbJu@lCFfE~DbHdA~Kq@lAuEzCeA|@z@hC_@|AzBjBd@rGDtBfApKB_EeNy@cfC}tAgh@']],
  ['الشملي', 'Ash Shamli', ['upt@g_mAxBxNtBpAdMc@r@e@~AfBrCj@r@rAvATT]hCxARs@w@mB\\gBvHOh@o@MqBXc@fEk@fCgBx@oAdF\\`CqADoAy@qAd@iHq@{@O`@aAg@aAkAsBEiF?kBiFJ{Bn@_C@qBlAiBBk@{HbCaBvAqAKO{BRc@c@uB^aAhA}@K_C[g@y@q@mC_@{BqAaBOoAPcAk@uCbAg@zCgD[iBLkB|@gBlDyA|JkBI_@a@aBSoBxCPfC[d@gB?ChGt@WfArAzBJfEqAVbAg@tB']],
  ['الشماسية', 'Ash Shimasiyah', ['}_q@cxuApAHu@i@hFuOsMeD}WvQuOdDiJn@HlD}@vBL\\hIu@|AJ|@jAdB~@l@bBxAo@t@CR{C|BB~@m@lAUFmCd@e@c@yAbC_BPFRrBf@z@j@[HsAd@q@x@DJk@n@TnAg@l@bA~@mANXrBe@']],
  ['الشنان', 'Ash Shinan', ['aqs@i{rAkAkFcCcBcAcBgFeC`AcCcB?_@a@a@^a@cBeCeD_@??_@eD^?^{BB~@r@CnDzA`NzAhGyA~ESjCRlBv@zADpCsCbDsC^mD`JXfBQh@XfAjFbGv@vBPfDnAbBv@yB|@[j@^d@QdAjBjEe@nBUdBd@dBnD`BkDtEo@TcB}@]o@kD_AIq@eBzAi@z@wBd@\\lBSbAsBLgDe@w@SmDlCgAgAu@^sClAsB|@AyDmD_CaA_@eCeDeD']],
  ['الطوال', 'At Tuwal', ['_f_@gorAt@k@CHp@Cb@ZRGJRKSXEFgAXm@NG]wDMaAKJaAXaBOMIq@sAEeCIO@kB{@GPpAG|Ad@SLJq@ZMPWIi@w@YFZx@Oh@`@t@V|APTl@b@d@v@x@GVJAlA']],
  ['الزلفي', 'Az Zulfi', ['i{r@quuAhJo@tOeDdH}E]oD_FdDwBk@|@_AFwBa@uDUUWgBu@gA^}@BwCy@iCsMnAcB`C_CJ_C~@cLhCeFzB_DrF`AtPzT`A']],
  ['بدر', 'Badr', ['qzn@q|jAbAg@tAK\\jBxAQf@PTbAnBCn@t@HhAf@d@`C\\NlAf@ZK^YM_Av@W~@l@jBr@h@DlAl@`@ZYj@x@t@LbBrBb@FTE|@uEr@aHj@`@Ba@ZPv@OlAgDZx@v@X?d@x@hAbAh@\\t@b@Sb@lAl@DAdAViAHTTAMVp@u@tB@Vq@SSLe@UdAi@JMOX_@[q@v@JfAmAhBK|@a@[Bp@Mw@eC}@}Ac@ARc@EmA]oBJKbAb@r@KxA}ABeBr@KNo@l@U}Bo@u@mAeFY`AkEjBcBaAeDLkAUoAu@OoAyAg@PCn@uAlBm@_@iDdAkBAo@x@{Ag@gBNXZp@C`@bAXIIvAYH`@jAEjAoBSEm@b@u@CYe@Ko@j@gAJwAI_@c@aCzAo@Ag@[wAH]bAJNJ[Nl@z@NXbB_En@eDrD_AJ]dBw@aBu@K_@k@k@t@iAF@tB']],
  ['بدر الجنوب', 'Badr Al Janub', ['cob@{ntA?b@dAfAtAPhAt@xAq@vAlAZBRRTSt@dAF\\ZF^QH^vAc@^h@bALv@]rCPb@LAOTUpDe@_@a@mBBL[rAWdB_AZy@Es@H[GS]Ga@cA_Aw@k@OeAEuA`@mAK_ATm@iAwARa@RoDo@aBsAq@?g@`@iBtCi@bBq@fAe@H']],
  ['بحرة', 'Bahrah', ['m|h@wllAmAlDwAl@[b@q@tDo@dACZp@v@lCsE`ANz@jAhB|@dA}@ZnAaABc@d@l@f@jACJb@t@OfAuAb@LfB]|@\\fA@fEk@~@c@`D@bAh@ITJHd@Mr@{Af@[GWOJRu@NLT_@HRe@|@v@OxAo@^}@IGaBvAKW\\OP}@~@GJ^x@c@tCwAw@g@l@mACeCk@aA}A[QaAkAQ@q@{@i@a@cAeBwAAUZWYeCcAUCgA]WQo@_@CAk@]SIyDcAKm@s@oAYUi@u@R}@CRr@If@kAWsAf@_@vBFd@k@dADnAgEfBxBdCVATiAv@l@hA|Bz@bFo@l@hApBOpCUd@eBhByAp@yB_A[e@UcBc@_@sCE']],
  ['بلقرن', 'Balqarn', ['syd@a}pA|@XNI[}@CNQ[@_@UZ{@SSw@u@_@aAmAKUHk@[WQPs@EAJu@\\S_@@UREmBgA[v@Dh@Uh@m@`@kADaAYW_@VK`@sAKgAY]}AYKXj@tBcAt@KdBUR_A^aABi@a@i@?Yg@gExDe@FkBnA@~@LNKRXXk@\\EPpCOh@TTUn@\\fBG|@hA\\Ad@p@`@FPUn@CQH~@JCPt@BtBfC\\cAAYc@U}@mAy@SMQDKv@OrBChA`@rANr@m@t@DRNbB{@XDVc@^J^_@S_AFQj@A']],
  ['بني حسن', 'Bani Hasan', ['gaf@e|oAa@F[KiAPONg@JUb@i@PFLKHc@EWHUZJXWNHL`@DPDx@MHOBFbAA\\RBGUUl@GTFD_A^M`@F']],
  ['بقعاء', 'Baqa', ['udv@}suAuJhCVhThBtIsHzZn@nBtCxAbCdDaD|GTjFu@OiBjC{ESc@|CkA|@j@|BuC`DeAUkAtA_@nJgN`KiDpZuBxFtBdInG|AzDo@nA{RnAkCdJsHnBpDhC`AnAeA`BBpBcE`OXjBs@s@oFhILDbClBR~@dFdF`FvBd@`DuAvA^iEuJgA}HdCiAhFsPrC_@rCcDqA{IlBkJ{AiG}AkTuJRmIsO}AiL^{@cCkHmImKiDvB']],
  ['بارق', 'Bariq', ['cuc@khpAC[a@?Ns@uA{BCYHUGQr@_AKMQLOEP_@[Iv@{@b@Mg@Ya@CKc@RWrAa@KYJk@\\U?a@d@EKs@VIp@y@NBUxAn@JZk@IU\\KW_Bk@Uc@Nu@CkAuBw@y@oDlBa@D@f@i@Og@Tc@x@f@X?^vApAc@Vk@fAo@PME]M]DY\\s@Ta@eAAuA_@~Ac@\\c@D@XX\\Ef@XRIj@Xb@b@s@z@HA|AjAXL`@VGRd@g@d@N^q@hAT`@WZZJMzAYNAVe@CSv@HVGfAr@n@Zx@d@RZm@D}@z@RC[LWfBw@?WZe@j@EPQx@CXu@']],
  ['بيش', 'Baysh', ['iba@wqqAAGTIHc@r@Yn@ArB\\@KLAc@KbAMJH`@@HC?_@RH?PDSFF?Gr@FdAG~Cu@bFOo@UTJsADMEYNY@YUAa@c@`@KGFHEGk@V[VCGYFn@oALs@ZFMm@q@w@yCnAm@JeAKLkAGo@OMYaAq@SSg@o@k@}@{BM}@aAqBaAMg@cAi@?Tx@f@r@@T_@k@_@?{@j@Cr@f@`@@Lt@^AfCS|@MHLr@c@R]n@@RH@LX?`DFX`@HHf@`AnAn@^']],
  ['بلجرشي', 'Biljurashi', ['cne@kmpA[SyAsBu@CBQ_AKTGs@@QTKIU@e@q@]@}@iAoAAWHa@IMSUTi@UmCPIIv@g@a@Os@JWOo@?k@YCYmAm@Yu@a@Sq@ESQALC`AMHId@AlA\\lBAVVRf@zAz@TZZdE\\^JN\\fAVTRf@zBb@fA`@Hp@~@ZPbAJf@^`DCRi@a@_AAcAVi@dAm@_@QVWp@DTIx@g@Jg@']],
  ['بيشة', 'Bishah', ['kzf@sgqAAfA|AzCfBj@j@QXp@rAXXt@|B`BjCJCcChCiAfEyDXf@jBd@~B{@JeBbAu@_@oCvBv@JfAq@nBvBj@rAi@j@kClBfAUZX^p@i@z@@R_AhBc@fB}ATiBWw@d@U}Ao@Pe@u@h@sAUz@{A{@PAkAkCeC^UEaAzEOjA^pEo@tBJrDeAh@Br@v@jCiBEy@yADXw@KWxAk@]{Bh@y@qBiAQs@sAGCaA_@[`@w@YyAoBT_CdBe@u@s@@e@d@mAILiE_CyDc@`@QzE{@|@wBMi@bA_@i@wB`@kAo@yAGUX[sAWOUVg@uAyAgA}Bx@uAe@kATmDi@qA\\cGsCkEfCyFt@L`@e@XIfAo@Fs@o@_AJ_Bs@[t@dDhCOtB\\lB]r@l@rAxEMRtDvBnAvBvCOnA}BzDNvCz@bBe@vDkDb@']],
  ['بريدة', 'Buraydah', ['kpr@qitAdA{AvAM`@c@v@Pl@Wd@f@|Aa@b@i@^cDqCeJh@gFoCr@m@cByCeCgBQiIt@^d@qCjBnAdBqG~Cl@tCkBfAcBkCwAjA}BaAUh@`@fAwCn@wCfBiCj@oDo@wCdDgAkBgC`@uBdFgEbHSEsAu@oD|@nDhHvLq@?_@dD_@?^^?dCdD`@bB`@_@^`@bB?aAbCfFdCbAbBbCbBjAjFFqCf@o@qA}Ck@AXmBe@iFj@uA|@k@dI~DbB_BuAqBO_Cn@oA[}ALkAg@Qd@m@J{B`@s@|Aq@zAZ|@cCrBg@~@zAd@IBn@nAUb@rA', 'cgr@gvqAj@aBxAt@jAi@jAsATiA|BTnA}A|@qDhDeFaBd@sAq@UeALs@q@yAl@gBMaC}BU_@[iD`@cCq@rAuBxAy@j@h@tBy@dAeDDkDv@ZrAdD~BaAdAgB|A|Ar@y@vANh@c@Qq@l@JrDnA~C\\|GfBtChBjBb@Xz@rBVr@f@v@gBg@q@Hg@jAgBq@s@hAkCgCcEDaAgAIPm@g@_@Hw@w@_AmA@{CEG\\iAZl@d@WdDYQaAb@yAGe@mBhAcC`A]eB?kBPyC~AcA`Aq@nBWDyAEeAm@wAd@sCkBU}@_B~@WOu@z@Ek@u@TGwBb@uAy@X}BYqDl@Ah@uDbCYMJi@{BOiAcCq@XX~FQtAtA\\^n@oA~E~AlGl@|@{@`AOpIwCzCe@[i@BM~Ak@~@V\\dAPIlBlB~@^rBjA`BZrAb@^', '{vp@ekuADMcBkHqByAu@D[OU\\[L?b@q@\\OT?b@_@f@\\d@GVBb@KTNTInAZr@LL~A^E_@~ACbAe@t@i@JU', 'otq@qsuAa@w@Ba@KUK{@GEg@FyA`AK\\F\\VXBVEP_@RGlCXI^^c@bB@\\r@WJO@f@`@BEf@x@nBh@Pp@yAUk@CkB_@g@Mo@DuB', 'gvq@mbtA?mBUu@U]u@UOAYVa@EE_BoAbAQpAc@x@Mz@~@Cp@VrAU']],
  ['ضمد', 'Damad', ['ko`@ezrAq@a@S@u@\\e@t@Dz@j@z@XP@ZTTF`@^`@?ZXHFULADf@hAb@^\\h@tAz@}AG]H]t@G@Ki@o@UJ]O@_@[o@Pc@AWoBy@AUWG']],
  ['ضرية', 'Dariyah', ['ixo@ebqA`EaBlIcB_@wQpNiG?sNcB?cBiGbAiGcBgCmIcC?fEa@?a@eBwBbAuAqCe@MYp@j@lBg@`AeDcCa@gFeDkF_CeBIv@f@^Ql@fAHE`AfCbEiAjCp@r@}@dAWhAf@p@w@fBw@Fb@vB_AlCj@hCgAlALrAa@DOb@d@dAOd@r@vAKtBiBJuAm@aBJk@lAq@H?~CVd@zB]`B^bBU^xAzBs@E~E`AnAOdCf@z@UhAvARdAzB']],
  ['دومة الجندل', 'Dawamat Al Jandal', ['mnw@annAuD{@qEoEuSqBiDqBmAb@eFrLfBlKw@tKtAhHyFzGuERkIdN}BfJqDrB}KdAwLeCoLYiAs@gBtAs@zBd@jBgBtCk@~Gb@~OhChGgAvBpQd@k@qGzB{AWo@t@VYmFbAqAe@sC~@N|BiDfHtAxPr@lCpAdCw@l@mAKxGtIhB~@lAvDoBjAlAfDk@x@tBlCMbBdCk@v@tDzCtIAhCo@`@n@jCKI_DdDcG|NiCy@kCVmCrEs@vGP}Ec]iI{LiBeJkLc\\']],
  ['ضباء', 'Duba', ['}jt@avfAaGAg@j@Zt@{ALYxAcBo@_@_BeCfEPnAoA`C_DlA{AvAh@pDbBp@BhBs@zCcAr@i@tAZlCs@nDmDnGuBP_DpDY|AcDG_@zD}EhDaAbB`@xA|EzCZzAm@`@QvF~DzCGi@pAaBj@cF`@C^xB\\F`BwEbA]~BeClBUl@iCtFqBt@gAvBO@c@Df@x@MzBeBdAKrCiChA_DbEcCv@ShAx@|AWhFgFt@iBzB_CvD_AwA}D\\kCq@{AEkBqGwCgBS\\mBj@Wf@eBuBgAe@iAj@_C\\Mb@j@CwAsB@It@o@cAsDq@uBl@_@rCcAy@?iAi@J']],
  ['ضرما', 'Duruma', ['aco@}gxAr@uAjAq@b@o@~Foj@jAiCCsDo@P]r@k@Pm@rBAbAc@zBgAzB_BdB[AoA|@Sw@aAoAQiB]W_@^c@E@pDXvCwAJsEbBkAdBoAhDT@HrAz@Dd@r@dBNjAzIhARRzBx@f@']],
  ['فرسان', 'Farasan', ['my_@o~pAIDBPSl@i@b@KAQo@DYEOJ[_@?EHAWYnAw@`@k@[OHDH[DKd@JCn@b@Xr@?z@^JpBaAJW^Bt@wARqAGQFUZCb@UY[QRg@N', 'os_@wkqAZl@NFK@KUELE[[EFr@u@`@?Z}@h@UKGHHBYERPYE?DSBD@AFSDJBB\\HABH@GNDMNBNDGJJr@?\\\\F?IKHD\\OAq@GCYTGCN]`@KZN@JQFAN\\`@?JKLOC[PK`@GGBHG@Rf@JNa@fABv@Qd@u@h@UFm@CQX_@AQh@SPO`AEBAGIVSJEf@t@GB[l@]`A^?y@EXEQNa@f@e@z@Iv@aATa@@e@x@q@H[LILo@GM[CAgAQ}@FaANm@j@OZLNVDh@JBPeBT_@l@]H_@E[i@O[X}@AKNS?c@c@U@[KIF']],
  ['غامد الزناد', 'Farat Ghamid Az Zinad', ['}be@qapA?IMMEi@w@K{@Ls@g@ES_@Bk@d@c@BEYa@i@_@{@U_BKOq@`@q@EWV^Pf@n@f@Nl@`EOTM@YKAUJMGISCMN[@BLVHMVZl@LFI\\d@`@`AdBp@VxBZn@X|@lAPt@TJREz@h@j@Ip@D_@yAcAw@HiBMUA[Jw@i@s@?Qc@@Ve@W_@']],
  ['فيفاء', 'Fayfa', ['uw`@acsA\\f@dAXTDNM^@`@k@j@W?q@Mc@Rs@k@Fs@?SYUHi@M{@Lm@n@OZ@Ld@@']],
  ['حفر الباطن', 'Hafar Al Batin', ['}`w@o}{AiGLgInFgEjw@pArGgEhmA`EvF|Ef@|OgAtj@rMbBdBuDxCRnB~HGzFuBfEgI]wBsBuB~@}ChSwC`EqEt@oJa@cFfA_AxBdAbDwJbBsAmB{AeTo@aGim@cFgNiJyJhFkNqFaUwIkAuFz@WlCeGcBgGkFoFrAwCvD']],
  ['حائل', 'Hail', ['a|s@wyoAv@FXmAbAdBXo@dCLLcClEqAd@wC~Bu@i@mCj@o@iBgFgCmAOkB_C^aBjDeBoDeBe@{Hz@eAkBqAMuBtCoAcBiA_HkFcGa@yE{@pEeChAfA|HhEtJwA_@aDtAwBe@eFaF_AeFmBSEcCiIMr@nF{Bv@qN]qBbEaBCoAdAsCw@IkB{AoAqFlDcEpGsAxN@lv@fP~i@hIzL|Eb]jEfE`IkQvB~A|AlMb@_VnI_PAoqAbBmI[{CxDwBDkCj@MzDvAfBE~AyAjF`JrD_Bv@ZnBaB']],
  ['حقل', 'Haqil', ['qfw@ycdA~@yB|@kEg@_BXeFmAcASyCPIZT~@jBR_@IcASy@c@YPy@}@gAc@|@w@gA]AWhA_CkCw@v@aBVq@xAuB~AC~Ek@tCcBnAeCbDuBbAeDx`@bA`@h@OTl@`BYb@z@d@Gd@f@hAFLTlCNtAr@`A[l@^dABhBh@Ta@v@?jF~@[oAn@y@m@Gi@uAs@?qB{@eBf@G]X{@iAoEEiAb@sAi@g@l@g@~@_C?aExAH']],
  ['هروب', 'Harub', ['az`@_yrAEIVyAMIYDIM[Ju@GMe@c@BAq@_@a@AWK@Sj@WHUv@k@DYQi@Ce@c@WFK`ABn@g@~@RTh@W\\DHPMV@v@V\\[Ec@Zd@z@?^ILJRh@?f@bA`ALJIISPYAu@h@VXIUiAFWbBDEQHUC[z@k@Hg@']],
  ['حوطة بني تميم', 'Hawtat Bani Tamim', ['qbm@_jzAfEn@vD|BdCdFN`C}Cp@RdArBpAJxCoBjAeAzA`AtBjBZfCpFrCr@~CMeAaHRkAtEhDzGjKzEG\\m@Eo@wBuDcBoACqDgCu@_@y@C}A`@{@WoCVgAi@oBp@wBh@sAnAg@O_A}@o@pAiBo@{@tAoBFwDWu@eC_@Xo@@gD}F}GaCiAq@uByBU{AXeF_AeGxKdBf@GfDmAqAwBDsBaBcAIY\\MhCiBn@|@nACt@mBHQ`EhDlB']],
  ['حبونا', 'Hubuna', ['k_b@sutAnDn@`@SvASl@hA~@UlAJf@Wl@IdADj@N?[c@[g@gAm@i@{@qB{@e@}@kAYwCDSj@k@HYVSTqAiD}@o@a@c@eAQKu@CGh@BrCu@dBD~AW|@Dl@V~@s@rAJbB']],
  ['حريملاء', 'Huraymila', ['ylo@coxAkA{IeBOe@s@{@EQyAyBEe@[Y{Bp@qGm@iAAuBh@aCo@_@c@{@m@Kc@mAiCLu@Tq@aA{@b@uDuAM_Bc@?Pv@wAHRl@eBNq@WW{@Hk@m@k@eAd@a@CA|@i@At@dAA\\m@LYUm@LuAvBLfAm@nARjCZ^j@JpAnBzDOnB~Bj@@~@f@TZmBjAJj@rJlANfFlCi@XVYj@bBQJ`AzBxBZfAFxAl@RnCH[nAbAz@\\@d@Y~@wD']],
  ['جازان', 'Jazan', ['qha@m}qAASRe@l@]Ms@LIVcBEiBq@WAM[OGQ_A^K?CMe@RANMLAFH@KXKOU?CSU?Uc@SJ}@Ki@[DOu@QUQBd@Ud@ItAi@p@JbBCx@QZT^@\\CTc@^RNn@BLOjAK`@p@m@ZM\\m@XGPeBPHVJKf@E`AR`@?VS`@PBRPP\\Fz@M\\UH_@n@[VcBb@gAXMVP', 'ke`@wbrATH?R\\@?HFCCDtAYd@F@LFAG?DK@JJDCEFADNL@OIRG?X@[PO@[ROHORBUHb@ANKAMANODHUCS\\]GBAKH?BJAo@^a@o@WiBF[d@]Eu@Jq@h@s@Nw@MPrA']],
  ['جدة', 'Jeddah', ['mqj@ujkArB`@bBrApBCdBn@PSWOeCa@d@QvB^d@OHlArCDF|Ac@Yq@HWc@Hv@^GUt@`@RbB[Ii@^INl@BW^VLi@Kh@`@ChDwBa@{@h@r@Xq@~DyA]y@qAg@Yy@nCrCXA|Ho@Nk@`@Ds@S@]dAEHs@XNSn@`@HO[bAM_@Vd@BCg@Bh@^A_@[t@AJg@HXJSb@NKTJUx@h@N|@i@KLRl@MQj@VB@]Pj@n@I~CsB|@VYe@~A@fBk@t@aBnAw@zCa@|@o@DoA|@q@y@g@iAI_JvAeC_@gB\\c@MgAtAu@NKc@kABm@g@b@e@`AC[oAeA|@iB}@{@kAaAOmCrEq@w@qEEJbAb@Hr@hBDvA{BUiEX}B|@cF_@oAe@mBnAuAiCeAZi@o@y@rA}DR']],
  ['خميس مشيط', 'Khamis Mushayt', ['aqb@s`sARsBwBs@M]eCl@iA@_@GYm@w@Go@FcBz@_@[sBDs@sAg@fAmBjAiCOwB}B_C}@s@?QXqEUq@j@w@Df@p@j@jBw@v@Lt@]VYHi@{@u@HSd@|@hA]h@XxAa@v@^ZKRNl@rAFPr@nB`Ag@`ADlAVl@yAj@JV]l@fBHCr@]\\|@fAXZf@WrARv@u@zAUVi@Zx@xBSFd@bADx@z@|BC`@s@Lv@r@j@x@JhBcAbAaALi@CQs@IKYy@Mx@kB?wALNHUVZvAo@VB?PeBbAVz@KZhB`@Xi@XHB\\jAd@`ACG{@t@EdAmA[[\\]^L@h@TAfAaAYOJu@|@u@eAWSeAs@?_@eAs@_@cAqFd@q@']],
  ['خيبر', 'Khaybar', ['qer@c}lAaCpAeF]aEvDgEj@Yb@LpBi@n@wHN]fBv@lBUtDo@r@dB`DoB|Nb@fEWdB`FvBx@dAnEEbBwAfBWX{@jCtAnAtA^fCbBhCRnFnBjDG`Bb@dAz@Y\\iCp@vBjAW~CiGb@eHa@cBPcF|A_CrBn@~BfGtIcBl@fA~BK~BfAn@[BiF{@mBNmCdA~AfQQCkFbCaHfAq@jHiUyJoDkFcIoDJiB}@i@d@mAwAaA^qDo@eBPaGg@gBhAmCo@kAd@mBm@[d@yAHmFo@']],
  ['خباش', 'Khubash', ['ucc@u|wArJdFjCRtDdB|BXnBtQjD~JdA|@uAnENdCk@pCpN|@j@e@fHw@fAj@@nAQtBs@XG|Bd@Bd@cAd@PpCdDEgGt@gEu@eD?mb@fEmJdDwj@\\sPoLl@cEdFsF`EeGhCoHvIyHnDsLrLwGlA']],
  ['خليص', 'Khulays', ['cok@e_mA[pB]R^tCXb@tAh@BTr@h@V`Bv@pAGPg@Ba@\\MUW?Fh@[t@Vl@Gp@|Bp@pAlAt@KTj@tCn@RMt@`Cf@JEh@p@VPd@t@\\z@xAn@A?j@hCe@nB@h@e@Nm@r@l@l@c@Rk@hBWtCiAjAbAXIjBkLd@eAC_Ag@oARiEMm@~@oC@mAe@iAsAe@oAd@q@Mi@dAk@\\iAiAOi@c@Uu@n@Zn@iAf@d@zEMtA^l@r@RJ^SZkD|Ac@EYqAWFJnD^bAo@PAiAmB}D}CuA_A?Uv@_@Dc@YQaBa@u@}AuAkBJaAMgA}BqBM}A}@Qq@[A']],
  ['مكة المكرمة', 'Makkah', ['yjh@}nmAHy@i@k@cC`@k@YY_AcAt@cAe@k@lAe@M{@Pe@Ou@lAoAu@Qu@JyA`@}@}@Y|@MMw@}Bn@uAOQiAe@J[UeAHm@[aA@Q]BcBe@Qg@Nc@zDy@lB\\dAvAjAVbAr@f@Xr@LpAQpABpAd@j@LfAv@fAnASn@q@Z@Sj@f@bAFlAe@`E\\Uz@uBz@PTXHnAmBhAPfAl@B~C~CbBb@rCDb@^TbBZd@xB~@xAq@dBiBTe@NqCiAqBn@m@{@cFiA}Bw@m@UhAW@yBeCfEgBEoAj@eAGe@']],
  ['مرات', 'Marat', ['_vo@o|vAtAsA|CoAvBqA`A?lBkAvAr@vAmAz@qBZ{AjDsCx@eAa@{CY[e@Aq@Hk@x@gBG{Av@_AjAUGKkA`AqAPiAeAeCb@k@p@Y@_@k@sCYQeC[y@g@Mk@AgAUWwA@[XmAfEu@FcA{@c@`@c@e@WAy@l@?dB_@\\y@AyBeA}A^mA?ZlAGzCmAzGzAhDdBr@nAhAIvCZl@~@f@lBVpAQHb@r@h@B^_Al@Sb@D^']],
  ['موقق', 'Mawqaq', ['gvs@mynAU{CaAo@}@}DWoGb@}DUBAkAm@UTsAgDLkAb@c@|@w@[Yr@mAQkA|@kFaJ_BxAgBD_Aq@iBELa@kANRnBsErCZzCcBlI@nqAp@gAhI{E|HAvAo@tA}LWcAgEpA{BKgAsAu@VBiGfB?Ze@QgCnByClF~@xA}JfBmDjB}@hBMfDZf@{C']],
  ['ميسان', 'Maysan', ['wuh@cqoAb@zArClAr@MdAVxF]vAn@zCIj@d@LvDhBjAiA`Ar@lAc@f@c@A_B|@cBMW|@eAzAeBSUvADzAaAt@p@f@ATf@D`@j@fAHIn@d@~@m@d@fBbATvAzCDBs@fAk@Rc@v@^b@E^^|AAUu@_A[I[LiBz@{C@cBfAeAzAh@@cAd@g@~ChApA_@DYm@wA@uDn@Yp@qAz@QRZn@GxByADWf@Kb@w@[gAfBK?k@_@ICg@sA?q@a@wAPFSm@iAOLq@u@]?Sg@eDGIYgB_@Ca@sDRi@My@}@[sBUO_BFTj@E~@gAx@WwAe@WOwAyAMXjAS`AiBj@c@aAy@M_@vA?pA[A}AgA[^W?Fv@iAx@qCx@]aA']],
  ['محايل', 'Muhayil', ['igc@kxoAt@a@l@eAy@w@]gB}AqAa@yAl@gCxAUa@cAD}A`AWRo@nCiAl@`@dCVl@`AhCiA`Cc@j@k@tDg@p@F|AbBh@NrA_@rC`@gAiF?oAeCo@mAeAQq@s@YuBe@sBCsB\\_Dg@}BdAyBPD{AnAq@dAcDR_EKiAiBQw@g@Nm@Mm@\\[I]j@]G]sAgAiBVY^VNI`A}@hBw@R]nIm@HeB{@kAR[~@}Bq@[n@e@IKT~ApCZTnAOj@TV~A]JHT[j@]AQITyAOCiAbAJr@e@D?`@]T?dAgBx@Jb@hA\\{AhAZHQ^l@Ds@~@Af@xAtCOr@`@?Ax@Xb@zCeA|@vFZvE']],
  ['نجران', 'Najran', ['oya@u_vA{AlCUxBq@nAbAh@j@~AfANp@pAjErAUpAsAlBXvC|@jAz@d@z@pBxBlC?Z~@v@`@bA`@J?~A[x@eB~@sAVMZxBBRX`Ac@j@qA\\DHe@|@]j@f@@f@x@Q~@u@IiCfAuAEsCTyBmCwATW]wAnAcA?Sc@g@q@Mi@iKqCeDe@Qg@T@l@e@CF}Br@YPuBAoAgAk@gHv@k@d@']],
  ['قرية العليا', 'Qaryah Al Ulya', ['akr@}g|AyNgDcDeE_Hh@eArAaDt@gEJuE_CeJScFt@|@{De@eJgPIqEfALlG}BjCjAFJjA]jBcBd@?xEtGlZiFjNhJxJbFfNrDbe@lAdGfHj@xAo@pAx@zBi@~Ct@b@hAzGsLxBcB}CcHjASxB_C}@k@jImTy@k@lA}JwA_BdEuE@_FpCgA|F}Gs@yAb@iC}@gDvFaC}@s@[wB']],
  ['قلوة', 'Qilwah', ['yve@cdoAQWGc@ZWbB_@NJPn@F@\\}BdAgArA}@KqAICCQq@AEKSBSMmADSIk@R{@MUJs@IOWBWO?MONk@a@Dg@]Oa@Ak@s@m@Ey@_@g@s@BCdCa@Ge@TAfAGP_@Je@l@YJoARWKKXo@BQT@h@vA`CNlAJP?^l@v@h@^LAFXUd@^KTBAVj@f@ZDl@Sj@R`@h@tALj@b@jBiAp@U']],
  ['رابغ', 'Rabigh', ['}pl@efkAm@TOn@s@JCdByA|As@JoAW\\nBDlASb@h@JnBxEbBSZN\\y@ZZv@YMVl@]YGTS@Pj@IrBiAf@i@e@_@j@OhDi@t@Fn@f@v@SnAeAy@B`@M?u@l@kBnBc@pAgAd@^]r@FTQHCWuBlA]lAhKqG[BHa@SUl@D@f@ZCv@u@dB[|B}AvBAKaAFj@^BQPhBQrBZPKWIf@@GY|@Bk@SDa@e@@OZQi@P[fANHn@h@?SFTHKXZKQELSr@PSiG{@N?k@o@@{@yAyB{ADi@g@Ku@aCSLuCo@Uk@u@JqAmA{Bm@Du@Wm@Zu@Gi@d@TpAk@w@yAWaBw@_AeBw@KaAq@B[c@qAW_@y@w@Q{@j@u@DaAx@Mo@u@UcB~Fb@b@^fBGd@e@?Cf@o@IA`ErAIvAq@OdBdAp@yAr@@xAx@n@YbAR|@MjAw@lAOc@w@[w@zDkA`@cAhBcBe@mA`@KZs@@u@|@b@fA']],
  ['رفحاء', 'Rafha', ['m}w@gfwAiAp[goAvkB`AlDbB^dE|GnBBxHfDjC~NxC]^{@hGVdCaB~Kn@jCzAhIrK|G`SnC_RfNaK^oJxAsAv@RtCaDk@}B`CkFhEb@hBkCt@NUkF~CwGaCkDuCyAo@oBrH{ZiBuIWiTtJiC|MmPSoBtDyCqC{Bgi@}LkGv@}LC']],
  ['رنية', 'Ranyah', ['syi@w|sA_AKkAr@m@jDkDb@fF`A`F~D~GjD|@xAdAbEq@lCeEnHLjApFzKvIeBFlFdCfHWd@j@f@ZzB[vGqAxBfApFdKZrCaDhCzAzEGvL}CbBuAvA`AnCBNsFbBz@Tc@xEGZg@jDc@d@wD{@cBOwClCkGwBwCwBoASuDyELm@sA\\s@]mBNuBeDiCZu@m@s@\\u@_ImEsByBzAmU~BeFVyE`Bu@wDYyGlAwIzFaChDy@XiCUwKqDkFjJeK^{AxAu@oC']],
  ['رأس تنورة', 'Ras Tannurah', ['mas@gs`BGEgBFs@OAOv@e@^?BFJSJBAId@M?MMEYc@HeALIIa@VQFD@MlAs@QEUJ[`@s@f@U^IHGGa@|@c@P]f@aC`Be@dAWNCtAODJFRjC^bA`@Yp@}@b@]@uB^_CVD\\Ml@Ld@XZg@']],
  ['رجال ألمع', 'Rijal Al Ma', ['cya@mvqAIWM`@uEnACiBmAFY\\{C\\[EOw@SGcATyFHk@hAk@a@QRkATIRTt@AfBQvAeAbDoAp@?|ArBS|BeA~Cf@dAGl@UrBBhD~@Pp@lAdAdCn@?nAZ|@j@jDPLaAfAH`@tAcBTALPHG@w@t@_A@y@L[MMDKH@?TDEJJGQLNMOp@c@Tq@m@[IiBkAaAqCwAeDQkBVWs@PgFg@Iv@e@p@Bv@OIPnBo@v@@']],
  ['الرياض', 'Riyadh', ['szo@m~{Au@fHd@JlAm@tBlCCxAcANn@zNqIxXyDpDaChAb@V~@a@l@~@zDe@f@nAl@JnApAz@UBwBt@g@XlA_@`CbA\\l@oBK}CXs@f@]rFi@tBrFMxBh@l@DrAtAfChDuBhBgDxA{HjBqAVv@n@NxCsElAyCr@yGAaAkBz@mAaAGoEoAmAmAS_AuBgCTs@q@EyOvDwDXw@]sBsCIUoCyBV}Ak@kGZiD[yDzA']],
  ['رياض الخبراء', 'Riyadh Al Khabra', ['cgr@gvqAy@?c@_@Cc@Wo@kAaB_@sBmB_AVkAMa@eAQW]g@\\Bc@QaBg@AgAr@iAZQRDd@AVnADnA`DdBpHm@tDj@BbAbAZDfAdATBCLn@NXb@f@QNUJ{@~A`A|@zApBCxBWIg@a@MiAmAYq@[UUs@e@Ma@y@Io@', '}rq@}gsAODGEa@wAw@yAYMOBMdAJ`ACb@m@bAW`BoAVe@`@k@i@]Ze@JUPk@lAg@f@bCp@nAQv@D`@U^ZhAHXPXEX{@x@AROp@gAl@wAESWIYi@q@_@?SNU', 'uuq@_}sANOXsAu@iAgC]sATq@WWAkADGHLzA]t@Cp@\\PFXdD[XUfBHTN']],
  ['رماح', 'Rumah', ['qjr@_{{AwF`C|@fDc@hCr@xA}F|GqCfAVxAo@n@TtAeEtEvA~AQxEw@hDhAp@~AIbElFzBuDvBr@fCW|Ah@`@i@lGl@fBiB`@\\}@pCTvB~KzDt@aA`EUjC`CSkCl@oAMgAhBeC`BFs@cBh@@@}@`@BhAc@h@h@LfBtAZ`ASOq@rAEQw@b@?L~ApC|@`CiAxDqDpIyXo@{NbAOByAuBmCmAl@e@Kt@gHwCcAuBb@eFyHyBjBmBLq@i@wHbEgG_A_A}AcArAwBk@aCzCeE@qDfBk@cAiAM']],
  ['صبيا', 'Sabya', ['mt`@qxrAIOS`@Ef@DTONm@]Qi@i@e@KGc@RIf@{@j@BZITDPcBEGVThAYHi@W@t@QXHRKH`ApBL|@|@zBn@j@Rf@p@RX`ANLFn@MjAdAJl@KxCoAp@v@Ll@ZJr@?l@i@PU`@IPW@u@XeATKAQLCFDFURIW[W}Aa@UmAUReAi@uA_@]iAc@Eg@M@GTYI?[_@a@Ga@UUA[YQk@{@']],
  ['سكاكا', 'Sakaka', ['u~w@ojpA{@k@yA`A_ES}GlEgEAr@lDcHh@eCc@yA`AcAeFgD}BYoG}Ba@mBqB}@_Ho@aAq@HkC~DwHpGZfD}AbDyBTuAiB_Ac@]\\{@dEH`DsAR`@tJdCvEwBz@qC]yD`Au@jHjAlQmCxLm@jH`DfCPbE}GpMzAnF}DzF?vE~@dBxBqEjBr@nLXvLdC|KeAbCqAhAoA`CsJjHkLtESxF{GuAiHv@uKgBmKdFsLlAc@hDpBtSpBpEnEtDz@?em@{Dn@oG}AuBeI']],
  ['صامطة', 'Samtah', ['wv_@sasA@THHf@q@T@h@X\\f@HXC\\Y\\CZZLRj@\\b@fALZr@`@pBi@Es@Vk@`@LZRCC`@]HNn@`@`@z@LJJRGVNXCd@UX?PMf@?NKHSEEPeARkA@mAWKy@Fe@w@m@c@QUW}Aa@u@Ni@[y@XGh@v@VHLQp@[MKe@RF}AQqA_@A@Ge@@GUq@@[Me@Ha@VIm@TI\\sAs@\\s@Bo@`@[IBq@MIIzA^x@CJV^D`@GRi@R[@']],
  ['سراة عبيدة', 'Sarat Abidah', ['wia@}asAQYWBXgCEk@]U]_CXSMmBo@Ta@O_@FgAt@aBj@SCEc@`@cAM]_ABo@t@SDeAAy@o@iAl@UhAo@l@e@wAmAq@gAmA{@g@sAQ[a@c@B_AaA@eBUUYAeBnBm@Rm@IoBr@uAA\\THr@PHC\\l@d@MPYRNREl@d@Ph@`AxBvAVzA~Bx@OlC`GKb@Jb@bA`AB?z@{@vAxAIdFcADr@Wn@FNjC]x@rApAWf@FVw@[oAV@ASrA]Eg@N[hAGl@e@?ON??Y']],
  ['شقراء', 'Shaqra', ['kzp@{cvAdAcBx@OfBoAxBa@hC@`CgFxAmBbCcBn@FhAa@@g@fBF~@]Z]_@k@He@lAaAeAeBqAPmBWwAgADeDoAiAeBs@_BwDpAmG?aESg@eAfAk@HGSeBy@u@mBcB}@Ax@w@rBDpD_@ZqAEOj@{@CWRRvBj@fBKlBaBt@qDr@o@j@a@nACr@tAtBKt@`@h@i@hAGhBkIzEhAnBrC~A^z@lKlC']],
  ['شرورة', 'Sharurah', ['iwd@gy{A`@t|@xMEfI`KbXjq@nJuBrLsLxHoDnHwIdGiC|NcMfJO}AaVxSsN?mJmIwPySiGyk@mc@c[ky@wIcgBgLekAwSF']],
  ['سميراء', 'Simira', ['i|r@werAmAa@o@s@}@@mArBa@tBLj@z@f@oCrAT`Dd@v@?v@Yl@RLGr@cArBmBRe@]Iz@c@XM`@{Ah@@f@n@|@ZGb@PRxBZp@|@\\UbBzAy@`Bz@lCkA^Cl@TT\\N~Bf@hA~AlAx@OvB}AdETnAVXSQ}BxA?EKr@Y]If@Yx@\\fBLf@i@r@mD}@WsE_I_BaAKz@w@f@Yc@o@OBMyBoAcAcAk@Cl@uDeBqHoAaD']],
  ['تبوك', 'Tabuk', ['opy@k~gAvEhc@jZ~SlNnVuDtb@~IwHn@uJfDyD~CoAxBjCViAtAhAZ_AdAhAn@pES^mBwBRxClAbAYdFf@~AyBvKd@p@p@g@j@vC`Ca@bBhAjBm@jIdDlD{@`EvEfAgG[{A}E{Ca@yA~GmGj@iEvCTxDoGtBQ|A{BxBmFQcF~C{GAsBcBq@i@qDzFeDbEyKr@pBnA\\Ji@hB}@JaB`G@b@gDcCNo@uEaDgDz@{@kA_Ev@uACuDeAwArA^hC{@UaEeAk@MoEmAyA^_EmK[yFuD}@{F}G_CyA{Ci@oSfFoR?y@aCo@_A?qGnFwPnFeBSoAeLwHyAiSQa@o@yMj@wChL~FhEI|CjDwA|@xAhDZW~H}ENqBu@s@`Ae@aBoFeDiCnDqAGiDhBFnBqBhGnAdCKbLcNMqFxJj@pF']],
  ['تنومة', 'Tanumah', ['_ed@mbrAU?c@Xs@w@kAA[FORw@Jm@ZXVH\\KtALhAdAhB^pBLrAXP|@J`@\\Rp@h@ZJt@V\\Dd@e@`ADRb@Z`@bATCNI\\{@\\Ih@NAg@`@EnAy@~As@A[c@i@[Oc@?WIgA}@c@Kw@w@COuAk@k@e@Gu@Lw@cAs@H_@EKg@CAm@f@o@RoB']],
  ['طريب', 'Tarib', ['y{d@edsAVSPJlArCb@XMhElAHd@e@r@Ad@t@~BeBnBU\\a@Gc@u@m@Re@dACXt@v@a@Oq@x@cAsAuCv@Ep@k@pETPYr@?~B|@vB|BhCNlBkAf@gAr@rArBE^ZrCcAv@Fh@t@xAAxBc@Ho@g@w@aB}@i@aAqBs@aF?_BUg@j@s@gCUCAZo@j@]o@qBeAYsAmGkAeBZsBwAgAXBf@cAZ_@WYNoAOuI~Ah@l@wA`@i@r@i@dDiA@KRc@~Ca@^', 'y}b@w_tApABd@^Ln@VFZIb@dAb@ILDVl@An@z@u@Tg@RQX@LJLd@nAAj@O^Dk@iBJ]GQUY}@OUa@EaAPk@[OEa@W?GM[CKOQFUGIc@oA@WTKIm@B_@k@Fi@GKu@PiAv@q@JWCWRGrAT`@NBK`@Ah@RCp@X']],
  ['تثليث', 'Tathlith', ['ohg@qqtAaBt@WxE_CdF{AlUlL`IOvAhHfB`@cCxFu@jEgCbGrCpA]nIx@|By@`C|Cl@GZrAnBQjAn@vBa@^h@h@cAvBL~@cATcF_A_ApAsEpAQ`@uC`CuAQ{@|HqAhCVfC}ArBvAdB[`HjAlGaBz@sAbBh@rDm@^qA{AmAOeEfFeBhA{CfBe@]eAkBGaF{B@o@pAEuAuB_AlDuCqAU}A_Av@sB]cEcEY_BgBlCiDwCP_B}BuFb@}ByHJo@iAkDcAfA_AuA_@i@jAy@FiBeAKxDeEE_DtAfAbCBzDkBfCeEmG}@hA{Dg@iA`BcBy@oCzAuAEiGxDyU|AaCmA_@lEuDvC']],
  ['تيماء', 'Tayma', ['giu@qtlAoI~Oc@~UiBkN}B_AiHhQqEgEcMNeArA~@vE}NhCeDbG@jCvPx@dGpAnAdLdBRbDe@rKiEpGoF`En@i@fGuBvCgAhGJbQnAhDf@|@|G~BC|B`A|BjHhEpGb@r@c@vBqEkB_EvCiC~D?pBq@jB^lBo@oBcInAy@`AiDpEoDz@eEtHsB}@wB|AcBwAe@pCiFmCgGpBcDHqAc@gEnB}NeBaDn@s@JiCsCqAU\\wAUs@sAsCk@_BgBs@d@eMb@uBqAoB}NaBr@}H@']],
  ['ثادق', 'Thadiq', ['}to@oixAZoAwDWi@gD{ByBKaAcBPXk@YWmCh@OgFsJmAKk@lBkAU[kBi@oB_C{DNqAoBk@K_AuAgBkAaETu@`A_L{DEf@fA~Bq@hAR`Ca@|AC`BTnAjAhAj@BfA}@zBr@JfA]FNn@r@MJd@vAdAjBkBDgAh@Ol@cEhBs@hE`@Al@cBtClA~DfAhASdBt@dAFtAi@nF\\jAb@g@n@DjAqBzA@~A|@dA|BlBlAj@IdAgAlA?dA]pCbAx@@^]?eBx@m@z@f@']],
  ['ثار', 'Thar', ['ucc@u|wAjBvHXARxD{@bB`CzBx@|IeDnH{Bi@cFnInA~ARnBpBZ~BxAUt@w@NZnCnGdAxChCx@xBtAKXZsA~BQjFcET_B`G}BMEf@t@f@bEjBvAGp@t@OrBt@x@rAqAdBdAd@IlFcJp@?`BrAp@wBKcBr@sA]mBhAaH@_Dk@_BgAw@fDiIaHi@j@qCOeCtAoEeA}@kD_KoBuQ}BYuDeBkCSm@w@']],
  ['طبرجل', 'Tubarjal', ['eh{@msiAhBsAtEcH|A|Fs@nJZvBtCb@rEgBtC~@|IxPxAnAfJvDv@hDdCrCK_DzB_CtByFxBZv@o@pH`@JcLoAeCpBiGGoB~@IhB_BpAFhCoDnFdDd@`Br@aApBt@|EOV_IiD[}@yAuBvA}@GPuC_GiEbB}Dl@eFuD{Cj@w@gAw@[mAmCLy@uBgDj@e@gAe@EwDnB_AmAuIiBWkAb@mEm@lAeCv@[q@qB_@yPs@gHuAKz@qBlB_AOd@rCi@DYjAXlFu@WVn@{BzAj@pGgNg@{BZGlH']],
  ['طريف', 'Turayf', ['sn}@klmA_Ihz@pHdK~Nx~@z@b@t@k@z@n@fCIjFoMpJs@bA_@`@gBxABbA~@FtAdCfAfMDiDaX@yG~AeDa@AFgBoB_Dc@_Pj@_HfBuCeBqEI{CTaBfDqDg@yCq@hAkCOmBt@_FhDmAjBeFvC}EgEaCgHyDuAOoAgBUmAwAeAgDJuCqG_@uA`Ak@yAkBB']],
  ['تربة', 'Turubah', ['csi@impAKnDw@hCdBbAdAHtAtDr@j@mChAS`@Kr@RTLhDZn@nAqAxAp@]tAfAQFn@`AINaA|FaC~ENfBiA\\`AzAa@~BqAGw@r@_@xBhA^iDx@Lb@`AhBk@RaAYkAxALNvAd@V\\vA`Ay@OkBtBFFc@pAu@f@gAF{B`@mAxCcDhB_AJk@qAJ^wEo@mBcAeA~@o@|AVdAcASw@oCCwAaAcBtAwL|C{EFiC{AeBfCm@XcABcBa@}E@DxCyAYMx@FhBy@vBGfEaAu@Ji@eBkCyA_AiBz@uCU']],
  ['أملج', 'Umluj', ['}lq@olhAbBhA^rDq@lBaBb@RfAShALZh@MFb@k@rAPhDuArEcBbDP~BOd@r@nABbIr@pAJe@vBq@Gi@`Bw@Bs@x@y@S[oA^Lk@`DkBVcBxAmAvBUIc@VMzA?rByCpABnDgA|GuGbCa@nAl@hDkAd@AhBbAnAa@hBtAFn@WNSq@OhA^n@~@i@]ATKO{@Ta@h@RXUIl@nAg@`@Lz@qChBq@Wc@rC{@uAuBuC}AY}@r@eDe@_DXmCn@qA{@DmAgBoAfB_@QMyAgAoB@}Bz@eDqCIqBfAh@n@MvAyCnAw@g@uAzBy@f@yEoA]zAaElBW]qCCWi@s@@_AhBgAQaCfBcBi@m@}C}@MYu@e@AeCvAg@~@If@XRQ|@a@TBhD']],
  ['عنيزة', 'Unayzah', ['ktq@qcuAi@Qy@oBDg@a@CAg@_Af@A]b@cB_@_@iA`@]A_Al@}BCE~Aw@fF?z@BT\\`@KNzB|GrAxCj@A`@Pp@q@HHNSRBBM`@GBo@f@SFJHMbCCD_@HEr@\\fAc@rAjAV_@L@h@e@|@u@dAYj@cAv@j@H[]k@j@k@?kBNkAo@{@OeA{@M_@]ORwA^SVu@Pa@?AJqA?s@fAYR_AOKNQY[D']],
  ['عقلة الصقور', 'Uqlat As Suqur', ['_er@shqAtCbFdEjA~@dC|EtBbAnCy@fF`Ew@h@bFtA`@UbFlFlGdDd@dCeDjIgFfEiF`@iF_@@a@kFbCeErIiD{@MuAcCiASiAj@o@IgG{KwAIcAzA{@rHhAhA~Ab@mAl@Gp@wClDiBxEcBoFNw@mAiJdAkBL_DgA[{@Bs@`AsBo@}@qBHi@bEU`@sAcC{CRgCw@wDuAv@i@iCsDcB_@d@gABiDdF}@pDoA|A}BU{@|B_BhA}Au@YJ_@tAd@nAjG~H']],
  ['عيون الجواء', 'Uyun Al Jiwa', ['mfs@anrA]uAh@w@~Am@vAOo@_AAc@~CiBt@{@n@IOkAgC}ClBsD`@}BVv@Xo@`Ae@BTb@SJJ^aFQmANVb@MlAqDEkAd@}CAkAc@c@?q@i@L_@qAsARCo@e@Hu@wAm@Ts@I_@XWdBa@ZkAYy@BuA~AKzBe@l@f@PMjAZ|Ao@nAN~BvAhBw@`Ae@`@YAgBsAkEeB}@j@k@tAd@hFYlBj@@pA|Cg@n@FdAUnA^z@dDdD^dC']],
  ['وادي الدواسر', 'Wadi Ad Dawasir', ['ohg@qqtAl@yCtDwC^mE`ClAxU}AhGyDtADnC{AbBx@hAaBzDf@|@iAhEjGfBeCC{DgAcC~CuA_Auj@fJm@aT_BkBe@}A{BiC^}@{@{CdAmAtE_Lp@cHeAgE_EmCGcJt@uCrAkDs@sDzDiF|Bg@{AmBVeAyAoB~@u@nB_GuDsDeJk@EFqCmNcF^cBg[}G{IqE}B?mCqAcIxE~BhJI`CfD~@tBnDfArIgBBs@vBh@fCjB`@sAdAdA`KlEtBfAvJs@pBf@h@lKKvC`AmAtUbBbd@vGWt@nCzAyAdK_@jFkJ`PfErO_MxGmA']],
  ['وادي الفرع', 'Wadi Al Fara', ['krm@szkAzBf@n@y@jB@hDeAl@^tAmBBo@f@QnAxAt@NTnAMjA`AdDkBbBaAjEdFXt@lA|Bn@L]c@gAt@}@r@AJ[lAa@bBd@bAiBjAa@v@{Dv@ZNb@bAiBQmBXcAy@o@AyAxAs@eAq@PcByAn@sAH@aEn@HBg@f@EYgCc@c@nAkFl@Yh@jA`Ay@t@Ez@k@v@P^x@pAVZb@p@C]iB\\SZqBu@yCaA`@Oi@Nm@QIg@H[dBk@sAu@v@A][gA[?_@j@a@c@URqAgAu@Iq@uAcA[{@FgBnAs@Es@f@[WuAtA{AIOgBaAWPa@s@oAG}Ay@[o@lD_BdBl@fANfBU\\[SeAp@a@fCWP{Ak@EmBuD_Bi@NT`AYdAeBPu@Q[\\EdAq@uA_@`Bq@o@W`@a@Ma@TDvEh@pAO~Bz@fBr@U?f@y@lAx@Oz@x@EXl@D{@rCzA^Vh@e@dAk@\\Nz@']],
  ['يدمة', 'Yadamah', ['q|d@kuuAdEDJyDhBdAbBsAtA^gA~@jDbAn@hAnHSYdC|BtFQ~AhDvCfBmCX~ArEjEbBT~@w@T|AtCpAVaCf@k@jA`Cp@HbBcG|DMVsFrA_CoBOsEcGoGeA[oClAeAqFuBcBoEbFoIzBh@dDoHy@}IaC{Bz@cBSyDu\\u{@gIaKyMDVlhA~DdNaNz@']],
  ['ينبع', 'Yanbu', ['c~n@m~gAxF{Dv@DQl@`BNv@sAlCiBE{@t@o@AmBk@Eq@b@N{@]{AnAo@?aAhBaApBcDHaCcACa@d@YoAvA`@N]a@w@b@YUx@l@v@tCqEW_A\\`@Lk@a@KRFbBcCCa@b@TRi@Si@h@N~AaCe@KPu@p@Bc@OfA_@f@gBdA}@bAYC_A~@_AvA@rCy@_@Ax@UHaAm@Ec@mAc@RaB_BeCaEuAdDsAAC`@k@a@s@`HsAzEiFcE[Xm@a@EmAs@i@m@kBV_A~@w@XLJ_@g@[OmA}AOkAs@IiAo@u@oBBUcAg@QyAP]kByCr@OhBi@TQcAk@XeAs@}Di@Bl@]GCpAsAlCRbA}@XRbAa@|G`@P?n@Ur@bB~B_@x@EpCcAhAg@m@Gh@UAn@nC_@bAqAPdAh@FlBmBx@tCT{@dDA|BfAnBXjBbBgBlAfBx@MgAfFd@~Cs@dDX|@tC|A']],
  ['ظهران الجنوب', 'Zahran Al Janub', ['oha@cftAqDd@KF@JK@@Nc@MsCQw@\\cAMM]UK_A\\]d@@RR^tAr@LToA\\a@XMNLf@j@Vr@DEp@VJ\\@CYZQBR^Pr@Hh@ZHNG|@Rd@Cl@TTEb@UGcAP[h@EXDb@RB`Bk@fAu@^GZBDJXGTM?s@f@g@lAWVk@UECg@Qi@BUZ[Ce@Li@b@UDS\\[IM|@oApBeBtBaCEiAQBm@p@]A[RAg@KCM[QGQPk@JId@]Ek@pA']],
];

const COUNTRIES: Country[] = [
  {
    code: 'EG',
    governorates: EGYPT_GOVERNORATES,
    box: [21.9, 31.8, 24.6, 36.95],
    corrections: [
      [30.062, 31.221, 1.2, 'القاهرة', 'Cairo'], // Zamalek
      [30.87, 29.57, 18, 'الإسكندرية', 'Alexandria'], // Borg El Arab
      [30.37, 30.53, 12, 'المنوفية', 'Monufia'], // Sadat City
      [30.825, 30.815, 2.5, 'الغربية', 'Gharbia'], // Kafr El Zayat
      [25.29, 32.55, 15, 'الأقصر', 'Luxor'], // Esna
      [25.62, 32.535, 8, 'الأقصر', 'Luxor'], // Armant
      [25.72, 32.62, 12, 'الأقصر', 'Luxor'], // the west bank at Luxor
      [30.163, 31.34, 2.5, 'القاهرة', 'Cairo'], // El Marg
      [29.492, 34.888, 3, 'جنوب سيناء', 'South Sinai'], // Taba
    ],
    gaps: [],
  },
  {
    code: 'SA',
    governorates: SAUDI_GOVERNORATES,
    box: [16, 32.3, 34.4, 55.8],
    corrections: [[24.47, 46.27, 6, 'المزاحمية', 'Al Muzahimiyah']],
    gaps: [
      [26.29, 50.125, 7, 'الظهران', 'Dhahran'],
      [26.42, 50.08, 20, 'الدمام', 'Dammam'],
    ],
  },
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

export interface GovernorateName {
  name: string;
  nameAr: string;
  country: string;
}

function areaAt(areas: Area[], latitude: number, longitude: number): Area | undefined {
  return areas.find(([lat, lon, radiusKm]) => distanceKm({ latitude, longitude }, { latitude: lat, longitude: lon }) <= radiusKm);
}

/**
 * The governorate of a position in Egypt or Saudi Arabia, or `null` elsewhere. `nearCountry` is the country of the
 * nearest city: it lets a position on the sea front count without taking in the towns just across a border.
 */
export function governorateAt(latitude: number, longitude: number, nearCountry: string): GovernorateName | null {
  let closest: (GovernorateName & { edgeKm: number }) | null = null;

  for (const { code, governorates, box, corrections, gaps } of COUNTRIES) {
    const [south, north, west, east] = box;

    if (latitude < south || latitude > north || longitude < west || longitude > east) {
      continue;
    }

    const corrected = areaAt(corrections, latitude, longitude);

    if (corrected) {
      return { name: corrected[4], nameAr: corrected[3], country: code };
    }

    for (const [nameAr, name, outlines] of governorates) {
      let within = false;

      for (const outline of outlines) {
        const { inside, edgeKm } = measureOutline(decodeOutline(outline), latitude, longitude);

        // An outline inside another one is a hole in it: Luxor lies in a hole of Qena.
        within = within !== inside;

        if (code === nearCountry && (!closest || edgeKm < closest.edgeKm)) {
          closest = { name, nameAr, country: code, edgeKm };
        }
      }

      if (within) {
        return { name, nameAr, country: code };
      }
    }

    const gap = areaAt(gaps, latitude, longitude);

    if (gap) {
      return { name: gap[4], nameAr: gap[3], country: code };
    }
  }

  return closest && closest.edgeKm <= COAST_KM ? { name: closest.name, nameAr: closest.nameAr, country: closest.country } : null;
}

/** In Egypt and Saudi Arabia the place is named by its governorate; elsewhere by the nearest city. */
export function withGovernorate(place: PrayerLocation, latitude: number, longitude: number): PrayerLocation {
  const governorate = governorateAt(latitude, longitude, place.country);

  return governorate ? { ...place, ...governorate } : place;
}