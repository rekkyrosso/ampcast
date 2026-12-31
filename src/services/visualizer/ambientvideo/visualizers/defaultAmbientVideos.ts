import {AmbientVideoVisualizer} from 'types/Visualizer';
import {shuffle} from 'utils';
import youtubeApi from 'services/youtube/youtubeApi';

// Some sample ambient videos to get us started.
const defaultAmbientVideos: AmbientVideoVisualizer[] = `
9HI3UVKoesg rOSUaprXqiY etiatMRgFcM DYsMJiwiZSI _MZ7UZ5frCI HCx1Z92PjJE dIP7wWY4Znw SDxtzBm5vD4
A1m0SEqmmbE 9uZ8CCa0t4Y 35CTu7dWzo8 wz_ItcoR0-c uBC14kdHpa4 Tz77vqH_LJw K73lfmxDVR0 W8ayfyRWUrg
cbuldALGsaQ AJZon2grzmA H5ASEM9dMiA GE2YEq7vaLc MYGOdJNAzrI Oszl95YWfbs b0-IkxXyhmY QxE5VqaQ6oE
H6Xy97CD9Hs p-OUNPqRzII XaTxLSPh_Is 1n3ezT1cvAM CWU1pZVw0xM ry1Q7KaQdxM VlC5LSTvoj0 DMoAn4E_p0c
1bClbVe4QyI f6OZ01vvmko o4jE24WixcI BIej9P2LrzM dxw91a7C5BQ lN9LdcAQnjw VVkZKzTbWQs vXCB1zGGFiY
JHARFKMl8dU KSB1AZ0-I74 IGqfU6cJJc8 8zg22-ZCUfE WMlR8eJRS3I l4D6bnIdehk A5pbF_YBulo dRFRsKobN9I
QxS6PpMArMU IlDvBTDGanI SqMzG8xsynw mOmwk3WyYnw im2eWwIiTOc lxQS58t39_U yk076o8NF3k oggiHfuV4m8
p_GnUkm-G1M xVMsAgHy_IY VdZkfef44JI ZxOd8tmdsIM fszuqfJWKxc 0LGL_lx9XcA i_hU5eUrVIs D223br7vnpk
uZjCNtOeZG4 ZpXnEvW0XD0 -C8TYbhnVTU WzxSiEWK3cg ZE8vuq4aqNA 7HMw3bcIgRE ZJiCEDweLl8 lyh2kAjcmSY
tOWGsyt40t8 QLbPYQcUcgM xwf7EssFnXU -Pail6FITXc vvm8b2jAfv0 XkRFSnxXQ_w Ee0Qh_nIoHw 78rppSvbh7A
NXIaYDJql1c VWHTlq5Fcr8 ZkRjihsMdp8 e1M6jHcRrlM z9Ug-3qhrwY mA30W2dHQIo XIhEPwTMjWk -Tm4H4CrKT0
T6tapzmF_n0 7QetsPh7BPM xBDqge4w-XA suWbFuw1O_I OvStKpL5Ujo ZX8fSO8uTPg xX9xfFT-Qw0 hf3r9TNSsyY
-WIamcIaipI Zjc6DwVDvq0 eHjoav_sb88 7E0WVROBsEE BvLIJSmzAnY YPurG3WT8xI XyGcUXDuXVY EkmJlmU7uqw
wg3ShGfoOH0 EJArkl7K29k 9eFVeErnUzg CLDzwdixWsk B1-yyoNMUzs Ab5I38wGxko sVuqgnXD9AE OiRqM-4c14Y
Y0U0HAwpw2s G20ZaQfTWgs Nde5P8Ob2xg f-Xul0mdBCA ExStG9rRkoY tMzCwwvHwN0 iaVmsp7dU1Y TV4J01qGE8E
MPch_urCew8 eYpCCSAW3aw XfBNIrQ5JKQ -b68N6Q4Qus H3mdjo7kYiQ 9CJLtzzUphU yy-aMo2ds2k fVRSSNkq3Bk
LtPGmDskDiY U9rtWGI6H5A NHa506wwN0Y sFSrJSEFXu8 ubQKAfwSLDA aFsNz5VMyC8 h6yhFP_qUro GlotnVckHG4
PEgQ0dIOB5c KWz3SXWnFys MGRDy2PqCGk 4DcMcAHrURw ETwbuC3p1ls iszl1WqjQIk njcvxMb8TVQ Vpi5By3PG68
s0GZjaorycU 8ls8xBn70gM 2XREaQqoU1U MXL2qjIL4qI 9YqbQcfIre0 nAMkwo2eSbY 8DRItK-C7vU WdtkaLxc464
PaIH77c53LA FSlhSL8bFoI XLuV3_a-ro0 mo7mUJZV6DM IqWPDr8KCmQ v-QS_Kh_i6o zowLNSKyfI0 Xn8tufsbSz0
7gG4l70v8mw thurNCHVo08 YgryBZTMVZY XAmU3yQc90M KBUg3U3MRao v_My9t4gadA Xwb1xsWClCM KlH1g1x6RJk
yFqew9NnNvk LMSmWzCqlPE oN3glsVrnRY PPBV3hem5iM eqzVRpevI8s nSJ67PGjQfQ EoBF2xRsbAc KDUYy3xwCFs
RZOcoZS_52Q pSP9_otXcTU H36qe8NatNQ qgfd-uWTVwg -jxB4sIgafY HeYMIBFtwh4 fb0QX7DbqLg GX9J9AvoDYI
9IENFNxy5i8 4qo9bKRxgYA t0j_GdkG1BM hLq9J32lGRs Ww6twhTbNnQ IjNKQbm4AQ8 hg2FDCmqNkg tG991Undnbc
sh8l2-cCAGQ XDE5pd4V_xc C2BVXFIX7bY ySPxZpoqXZ8 hiEUaLX4cCM 3F4l-6GwkKM F399teRPBaY 2jw2eAIW8sU
WsCCYv2adkM wmV7Po_E0pw 9Rvtm2zGEl4 DGlAMkUjcY0 h2s_WOkfTXk 0VhxPdtX0xg 6vuFh6NNa70 ukOHqdPbYYg
H6OmEQ8RqVk JFMT1tU17TM FQqj6gN7M6M Xrwks9O2-JQ ipRwt3TDgY4 aVqRyfRviwA X33dmu12C5c QEwzFKoG7tk
h98nR30UD8Q Z7WpAwRjprI ilqlSBYfCGs tUNQL3KVUqA d-Hwz42Vfw4 RCdAP0e4W4w fURH6j91xig p7l6JQApzak
blSZ365wpfQ ADF4KgfhzPs LCSvpJbMc7w ZNNjvAKXlos k9DuPxFQ7HQ 7f2taFPyqxc vHf4WQtJvdI NXg0IKlrz-Q
ORHIVufNfRM RT4hEmX5OJ0 H3GL5jO53NU rS0G3BOvf_Q vp2yiZnjK0w eR5vsN1Lq4E yyNl2HuCTHk 55w2VtMNuvY
7qXiAaxxGBs fmsTHHtxAug l5jUOT0XiUM NLxwmtJSvk4 dv_QzcJGHAE kaPD4n9uQ2k r7HpeG2ofU0 O1AQcFpPs04
44ih4WRTyGg W5BmjLsEsB0 JkNlFaei_k8 2ttB1FzBpZ4 k3Q1vse7In8 7xltSb3VBJQ ojbiGfhnjTU _Qb7TJ-T1HM
gvT3gIDSwq8 4X95pykbYTY BPDznHIgVMA OIA5xQWkk2U 2uQ58Xwx1V4 UVjCFpYMR6A -uww0BzTb7g EqWBy5i8LyQ
szErNcJMCdA 5k1DGpr_qDw YNEkjkh0bYo jmjrpHYegzc eXcbc2gmDsA rVLOQB5kGGw F8MN0o6RS9o viim_l9gbF8
sBtYWK817-0 g0IvwhzSIW0 y7vz1qQGUd8 -0ewPjoBBNI S1emxk9UWBE 1muEwEFDKgk P0MbbslO62E TX9U62sj5nM
wwXpkTd1CaQ W2A_PcIhUVM ZIb8u6uJwBo TWjid2dVjMk gdJjc6l6iII n3Dru5y3ROc OOf4Z7tyLVM iDXDrTKJehk
wYhliE9O_3k nw0uvJZonBc cK7x6lUUsYo ltNMSx_imZU e2AUzM6QgGs 3cxyYOXiJss AsD5u6k6dKI d_hx39kXDUg
hlvfDL3nSoo 6L2xYzu724E URy2Ak-WRpE 9N-sp0FaZEA juSnrHAyRUk ctqujFKaFZQ orTy-IqN9_I JdkM1EBCCKs
ef1wAfrMg5I eN-RZVkFGj0 KPV1hFJIXrg ss0CxHCCybE u1rRUwx_Vy4 iTjgWeJMUJo WL9EOfzoSsA xrCNwCD-z-M
CC3AanQdQZA ZGLrP5eawdY HoOghpRTkvs N787WRdI35A Cw0d-nqSNE8 2vifO3_gjiM OeJ5xXrbkfU vkYBLYAGavM
jP4gBqxfheI HHi8qOtHnhE oN8q7p57nZw 6vnxzfejWN4 gVamQ6jodK0 iU5QjAbuhec qLIU_90P4Ac z8k_ximc8Og
ZFBoN7yIMZw 4mexI7cACZk bWG0rEB6gmc NDWpXTg3koc Vo2AcHSCRiQ UrfJgjQt1SY WXI7byeZk5s y8d7Ihe0IwE
ubmUJcwor3k CGslieDL-04 w7ljU-lmaK4 I0B21LjeSUQ PyFN_FYwqvc bxy9PFJRJ0g ahmrb5EYoxY HGxuVWpN8vQ
DNR1zyr5Go4 eyPhudLTuis aPWXL4ahxdY JB0A8Me8EKk dGy_6qyyY7c rxrDLgt5YFA uhcocK-td5E 4Z5FLeh7P18
VB0zDS9ITmk VukLV0AoeFA CouF-tNHV3g lTvYjERVAnY S27YOjpgaaE 24uCC_-zaaE DslTxXsDLsw xilGAQPx5Xw
vuLm2t58qIQ FDqQlAUDZyk R1OHRQoJOP0 fbqmVbEj9fg asL1AN3hifU fd8spJiYS0k 3ma3yXXc3V8 1U1We59en3s
iNm7PPqO6rM CLRk8SgtVS4 VYO8Biwffns 9Wm8Ij8rHIE ZMOC332wC7A doORhRob3Qg E2sSvVCRI4s 2aVxI4PSiDI
E6Ww7lpuZ2k Ueqm3PQKYPk eFiKAcbp2MY dAfMgDBeqwU MsUOx11_eLk LAFK1EvwulU OF0iDephya8 L_mlofcsRaA
eZe4Q_58UTU NXObT_Fl-xI DcIG7rBH77o _WkkH31sTMI ALJcKvnOjHM 85Y1N8avsXs NCY42RnUpCE 48rsDblF5Ig
0Tpq2mLtXDc Zp1Oajc7VQw WGi4XiEGe8M b6L40CEYVyM yFUOmWk_mnQ UgHKb_7884o mvIYmMo906E VoXOYFlJTuI
fsjdpo1o-J8 k9rKpHXwA1E vMp6g7HdT3M cU3XY6Ii8v0 NBIdmswtcnM k5sznEJz8BA R8W3U0Mu6t4 7iSOMLkFizU
6KBo0GhU9XM d5R3FK9vLBs N5b7Iy4W0ow ApIfV7PwKuE pughd7ysJyQ A-mPDdnzipI 6gqU-HL68wE RKWLu6UHryQ
VIlQIVVLWVs 6A-kQCdEIpI _lisL6tLbdg VarS6olPfTA va306f9aN3A YlPawyXaMJI wjMf_bEfqIc hNC6-bxHJac
3wmfKyupAx8 PkF4EKJQOOg 0aMUCiKjBDI D1KsEOUqCEU JdE_xc1rQBY omlVslJvzxQ FoS3732REf0 kNMOaRRBat4
qqC80mXlOKo MS2asGj1-_M NmP0RylitI4 IahW6hJ1-SM 9MIJm1NeUpE 2qzbMPpgtDw H3UY2gQfj-s 9kekiNImlsI
5zUCClmhjF0 88jpBZdsrT8 UdFae3BAH38 MAFdQs_yWvg Yk2Z_iisy48 p7G1lkYIFTM Fm-Di_UKHXM 7TML_MTQdg4
tffjAlDbBGU oaQ8UXlKDiw 5rf_gOfa7O4 MYG6FeY4SKg AVzdfRpE9Q0 1UxoHtG2qas o7XgU4ut6jQ IcOYM87wTRc
D4mdWvVONyg eQIzdzSTH08 tpRBHKAJ_tU sTy4stPcD0E p4jroQX6Hwk y2Zl-KXvdSk zffchwaq6KE jv7hNnJEWPU
DN-BxbMH264 mWaC_VSncEg 8x5Yzxi3LhA 0Txa_T4pHY4 sYYMBV68hmE 5rTo8-CPgU4 WbUgBaEsugI QytjUFgcmWw
6BLY2zj6pq0 W5Y0deEEszo U6jAaBK7idQ rHZlMW_zxaE 4Xp4J5RYns0 Xsf2ThMqNBM lUbOyYp91NU dpuTxI8KAyc
OIoAJfLDW1U bXK3EZ1AOZ0 nV62c0XBLDg 7ZWSdWxHAzY dY-bDp_3krs 8QdnY1lACEs BfkdRwJAeu8 qyCXiUtWhD0
XPuVQuqbA8c Q-iZMkvHnFw O47-jQYPznA H0RwPrdQs9g 5hkJkYLounY tlgv2urELis zHAbIALBaog uEgJbb3dEwk
RpHnKaxt_OQ GsqsG3axUCs eMv6SCniTPg 5BdpkKiY3Fw _85ElkxtQa4 z-No4hpjmBk zsdPYFPTdw0 9pTT6867XJ4
DUhdSWsapuA j_dTEOmAT2w CGBPXRi1nrM P9iRIGoIc9g Cy3okiPj26M TaKvapV_BwU jg5mnvYmrzU eG89_Vk_cqE
wqoJj3ZJnXA N3DgwOn9yGI mvUV0FNBnGI 5FJWKoV07VM VaTBFaLFvHk EwlhQziQ-kw c9Ydsd89vWc Id83Esvmmb0
09h57SoWrvE kwgeurY2omQ uLZlVUnQYY8 4jdV5FbvHpM 44KChB6CQOI XCUk8cRysW4 B4JAEGYEqQo _8fm1yqbPA4
0hvAQ9hE-V0 df2q8ciX2rU p08ErTYMOh0 MvmxZj9Bo1I fDZYQD1GDd4 cJwiiXmPg-Y fWnlQnposC4 pYqScYQZ-o8
Q7W4JISNmQk fryghm20GnQ jgtcAEUtgF4 XPKTAyKWoIo n5PqysUA4lU 0bJWDOTyCTY YJJA6pUx2FY xR7RK3QGmfY
hsNMJp8G5tA pO13fJttJBE iw44ObI2cig TQQGOlM4Yjs 001TlVo_jmg kt0qIFPQBJg 0tZ2Y8kpCLI bzADvjia-mw
qZezMIk7Oq4 ZHNYXUmEGoU 8dFr3YqPaeg M9KXG8jCq2U djP_T_rp09s Tyd_wjLfA_E ymRww99Yb-I zQrgF2izz2Y
W0Kl0QfMEPo s3BweFz3ACM IXSTdSv-Jlo mf5E3FDZ6rY 7JsOhtl_zG4 vr5dCRHAgb0 Di9jRVy7WHk cVdfUy_VMTY
LD_jcIQGl0Q ZXas8NdyLsE I8As3UbgHkI --qCu9yL5H8 74wsGjTZzGg Wey4zHA4nPg VArhsYKbKzk t76IJmQKzKA
l1RxmWxXQcM 7HagxwgIRcY gJgwJwg6Deg 1mD8V2trqcw i5ZbYQ1Nok4 YE3iWysmcBQ vdycBdIx-do UE-J2Dt8LNs
x_dVi_PC_sc z3oaQlq9weg gvusDEF3eh4 0wb-OBF3LOo tKC1zBZf8NM Moz3NHnVXog s7v0c2nKKGE HRIczsM6bIc
apwA8UQ_xeE 6BcYV3gqcFA OboR4uUfsXs oHrnBcYW6U0 iXI8oo8KpMA 4Qdd8khODKc KVKtVyhCMQ8 6h3zxMYjAwI
jMaWecFnC_8 XS3p0GDnLF4 CCc2EYQchpE Oj0l4QlC-JE pENN3OPwydk 6q81M5Xd5X8 IqS4kWK6aV0 8OUQ7eCqt50
gdAbs95GIm4 j800SVeiS5I bZIuALduxQU UyFoYkj8dAc q5hHF9Ofu3g UrKl1h8wWpg SNpXK6omAdQ 9D53rJslwak
marPYJY4Xt4 DCcQ-HOhOXk O87EBwZaC_U J_Qs64FctiA yP64H8aLEE8 Ml_PEaEBKi0 SolQqtVQ7vA al7T6Y6CoUo
nmm0zfspmos wUtgReo4pDM 2jQxGhS33Fo ZsMlXu09ghs brGguuW3Cmg HsW_yWGZL4g D-i2NeuFOdo Q6rBeODM2nc
_dc4BC47yP4 aA0uIctbpkw zQ8caaUxIvY WKF6roEDPvI eCE4hYw8AAI aociimwQN-s kk7tTjPOzt4 ryuJGfYs5VE
t4NKrOr9lAY 9BydRO0wmxs fVoMdt5MZKg eKWntyoSuzc -ylpGmR6NQ0 o5ZR_DJk2sY avSd8c-m3Wc M3u4Mus9y_g
Pd4H-TFjSkQ jMWKm-g5V3w ZR9YaU4EYjk 8zb0RirEACU crgLdtAGgIQ tX2eOe-warM WhOt40A_IVI ft2ZNI7ON5U
nNcWIiOm3cc qsCkRk8_1TM 0N4qvwho9ro EIWCd35gb_g FBkv7kganME jSOGRxVEA0M k_DswGGJd4E BL7N-m38jyY
RqLDxm4zK2U DXkI0slJ1ds G9aK46YPegw 1TUl_M_5CQo b_yoK-RZ6u0 4uBKTkK1brY DeZT8aE7aEg sbgHOQquAO8
uBeX3oYCbuw 9udylvYXRJI Go-_MpbgOEs yK9TbffTUJM AhsU0_LORrE BYlyi4jQuas OptNpYyzg6o 6YdNdhr9DnA
JeeJJ42TKQU oXZZ1rdiHsM NZrsxHgEli4 bmuqxFjoebE 1u8a7MtMN20 r4MGIgCyR_Y s0S5xtf0FdA Ov8IGLbSrg0
r1VScNrvsCE iD7lqPLey0k WaNZ2JEb8Hc WRP5-moIi6k 0c964byRe2M sdyvi_2vJPc ibNrPjETR_k VbIWUz-hLgs
tfbDfi7L3dM 5MP7Kba-j3M eSeWGEr5ACA Kf2-5tpsR6o sfwe6cqhajk ZK71ToxXDYg TgyksDGKLX4 kKXWX4nGDlk
tzk6aB_Zntk QWVzh7b5kq4 tKi-OVSbEPI 3wmfKyupAx8 rwN1VlsQEI0 skuBxkU4Z8U B1yUQwpNhJA Vwezo7x0hcw
25YIuwBGudo PXVKkr3vjQo ft2FOzpctxc BaB0E5dyomo EgSPSMqYBYw KlcsGjI6Jms hsKiu1jH9oQ zg_a14APMk4
PS9awlY9eRo 661rLu77B7s -i-39lKtFLo W78BEjmEI20 nC8mM5FdKUk Sso-xUp1_vI 0vPLGGWjCXY HsJrGOVRgbo
MMn4yUGrFo8 GPQhIrp1AJ4 YzDb-jprmoQ`
    .match(/\S+/g)!
    .map((videoId) => youtubeApi.createAmbientVideo(videoId, 120));

export default shuffle(defaultAmbientVideos);
