# Changelog

All notable changes to this project will be documented in this file. See [commit-and-tag-version](https://github.com/absolute-version/commit-and-tag-version) for commit guidelines.

## [3.14.3](https://github.com/klbsjpolp/skip-bo/compare/v3.14.2...v3.14.3) (2027-01-01)

## [3.14.2](https://github.com/klbsjpolp/skip-bo/compare/v3.14.1...v3.14.2) (2027-01-01)

## [3.14.1](https://github.com/klbsjpolp/skip-bo/compare/v3.14.0...v3.14.1) (2027-01-01)

## [3.14.0](https://github.com/klbsjpolp/skip-bo/compare/v3.13.1...v3.14.0) (2026-12-27)

### Features

* **web:** animate the handoff between local players ([8afc1c0](https://github.com/klbsjpolp/skip-bo/commit/8afc1c0cad8ca33175806c9fbcfb549d422a01f5))
* **web:** shorten the end-of-turn status message ([8a61b31](https://github.com/klbsjpolp/skip-bo/commit/8a61b31035d3c4469d6f0cf1f634734e77cb752e))

### Bug Fixes

* **web:** keep the hand turn-over within a card flight ([52a33a8](https://github.com/klbsjpolp/skip-bo/commit/52a33a8a912973383514261dcc30e2435a803752))
* **web:** never show the next hand if the board turns early ([9c40627](https://github.com/klbsjpolp/skip-bo/commit/9c40627a614affaac41d7c6c03d97dcf98e43c7a))

## [3.13.1](https://github.com/klbsjpolp/skip-bo/compare/v3.13.0...v3.13.1) (2026-12-26)

## [3.13.0](https://github.com/klbsjpolp/skip-bo/compare/v3.12.0...v3.13.0) (2026-12-26)

### Features

* **themes:** drop theme badges that are 15 days old or more ([e51754b](https://github.com/klbsjpolp/skip-bo/commit/e51754bfb6e1f23de6ca212fd974f442b61a0536))

## [3.12.0](https://github.com/klbsjpolp/skip-bo/compare/v3.11.1...v3.12.0) (2026-12-26)

### Features

* **web:** lay opponents out like the local player ([d9299ae](https://github.com/klbsjpolp/skip-bo/commit/d9299ae7b32ba92188e7ffadd2ddc5d1fc76a70d))
* **web:** size opponents by player count and screen ([cab05a2](https://github.com/klbsjpolp/skip-bo/commit/cab05a29f6006fb7e54f5269a9cf419626c0671e))

### Bug Fixes

* **web:** leave room before defaulting to large opponents ([93bbcd3](https://github.com/klbsjpolp/skip-bo/commit/93bbcd3ac0fe48892d7383444b4e3e6177540651))

## [3.11.1](https://github.com/klbsjpolp/skip-bo/compare/v3.11.0...v3.11.1) (2026-12-26)

## [3.11.0](https://github.com/klbsjpolp/skip-bo/compare/v3.10.0...v3.11.0) (2026-12-25)

### Features

* **web:** rework opponent seats on tables of 3 or 4 ([cf188de](https://github.com/klbsjpolp/skip-bo/commit/cf188de6bec47258f3b5898ae0e0cd3df11be9e1))

### Bug Fixes

* **web:** wrap the row under the board on 320px screens ([07b761a](https://github.com/klbsjpolp/skip-bo/commit/07b761a2b2f49ada32232359c419bbc1ded071c3))

## [3.10.0](https://github.com/klbsjpolp/skip-bo/compare/v3.9.2...v3.10.0) (2026-12-25)

### Features

* **themes:** rename Azulejos to Azul in the theme menu ([696f59d](https://github.com/klbsjpolp/skip-bo/commit/696f59d8e00416cc42645356056fd6a0a8032fca))

## [3.9.2](https://github.com/klbsjpolp/skip-bo/compare/v3.9.1...v3.9.2) (2026-12-25)

## [3.9.1](https://github.com/klbsjpolp/skip-bo/compare/v3.9.0...v3.9.1) (2026-12-25)

### Bug Fixes

* **web:** avoid layout shift when adding human opponents ([a175099](https://github.com/klbsjpolp/skip-bo/commit/a175099c62f4fc1f431ef1a472a36a0395334afa))

## [3.9.0](https://github.com/klbsjpolp/skip-bo/compare/v3.8.5...v3.9.0) (2026-12-24)

### Features

* **web:** add human opponents to local games ([f8bb298](https://github.com/klbsjpolp/skip-bo/commit/f8bb29884a6b28362bfe3ca5a7633f0171d541b9))

## [3.8.5](https://github.com/klbsjpolp/skip-bo/compare/v3.8.4...v3.8.5) (2026-12-21)

## [3.8.4](https://github.com/klbsjpolp/skip-bo/compare/v3.8.3...v3.8.4) (2026-12-21)

### Bug Fixes

* **lobby:** list reserved seats that are not connected ([53e913d](https://github.com/klbsjpolp/skip-bo/commit/53e913dd84e01602ac9cb5235afc091fc98164dd))
* **online:** a guest stays connected while the host is away ([6eb632a](https://github.com/klbsjpolp/skip-bo/commit/6eb632a51185cdb0ce1ee0e06f36a681d97040c1))
* **online:** address review of the reconnect changes ([8cf8c6e](https://github.com/klbsjpolp/skip-bo/commit/8cf8c6e733fea7b80066dd3662c76f207047f10b))
* **online:** address second review of the reconnect changes ([a12527e](https://github.com/klbsjpolp/skip-bo/commit/a12527ef22abf14f7415fc9fb0a7feced80e90b4))
* **online:** address the CodeRabbit review of the tab claim ([af6982d](https://github.com/klbsjpolp/skip-bo/commit/af6982d10a39c72eaeaf10042a1b0ab36e4d25bd))
* **online:** detect dead sockets and never keep an unsent move ([311706d](https://github.com/klbsjpolp/skip-bo/commit/311706d9d8659887be3e286cb7fd4b7e6e3bc25e))
* **online:** give the seat back when leaving for another game ([1e46075](https://github.com/klbsjpolp/skip-bo/commit/1e46075f496d263ebd9eccb8399c7413aedd745a))
* **online:** leave the stored session when starting a local game ([e1da275](https://github.com/klbsjpolp/skip-bo/commit/e1da275bc8effa32d8278af00e80e53cdbd6fc38))
* **online:** let one tab play a seat at a time ([e855e6f](https://github.com/klbsjpolp/skip-bo/commit/e855e6fc4081528ac11d9433eed285656c650dee))
* **online:** never keep two sockets open for one session ([811e856](https://github.com/klbsjpolp/skip-bo/commit/811e85670b31deb99fb786799b1ca97409ee4e55))
* **online:** probe the socket on network and bfcache events too ([b1c3e02](https://github.com/klbsjpolp/skip-bo/commit/b1c3e027a70470d82d5b3deb1955176ba9382848))
* **online:** resume the stored seat instead of joining twice ([590171f](https://github.com/klbsjpolp/skip-bo/commit/590171fb0704c59e1b637713e824b90dc1575338))
* **online:** send endGame once on replay; report unsent moves ([06f7ddf](https://github.com/klbsjpolp/skip-bo/commit/06f7ddfc28a7af8a9658e5de5feb8f2d890d54f6))
* **online:** show a seat's disconnection beside its name ([4aee5ea](https://github.com/klbsjpolp/skip-bo/commit/4aee5ea25d6e66fe645d826f32ce7a5788841b64))

## [3.8.3](https://github.com/klbsjpolp/skip-bo/compare/v3.8.2...v3.8.3) (2026-12-20)

## [3.8.2](https://github.com/klbsjpolp/skip-bo/compare/v3.8.1...v3.8.2) (2026-12-19)

## [3.8.1](https://github.com/klbsjpolp/skip-bo/compare/v3.8.0...v3.8.1) (2026-12-19)

## [3.8.0](https://github.com/klbsjpolp/skip-bo/compare/v3.7.0...v3.8.0) (2026-12-18)

### Features

* **ui:** put the Noël theme at the top of the theme menu ([a261c61](https://github.com/klbsjpolp/skip-bo/commit/a261c61478df124b8e6948884c44464ef4b8bef2))

## [3.7.0](https://github.com/klbsjpolp/skip-bo/compare/v3.6.0...v3.7.0) (2026-12-18)

### Features

* **themes:** add a Christmas theme, Noël ([214ebd5](https://github.com/klbsjpolp/skip-bo/commit/214ebd5a8d6a1737384f6b6d6108a528e2ff6805))
* **web:** self-host theme fonts instead of Google Fonts ([ebbc654](https://github.com/klbsjpolp/skip-bo/commit/ebbc654f16158006b4634e90ca9be2f62d069ab4))

## [3.6.0](https://github.com/klbsjpolp/skip-bo/compare/v3.5.0...v3.6.0) (2026-12-15)

### Features

* **themes:** replace Laine with the Nordic theme ([35e3a6a](https://github.com/klbsjpolp/skip-bo/commit/35e3a6af86713a6389f09323177f1f41b17ff5d5))

### Bug Fixes

* **themes:** back Nordic's rematch error in cream ([d8d77db](https://github.com/klbsjpolp/skip-bo/commit/d8d77db842203d226cdd9b039d8fd8282ba632a9))
* **themes:** tint Nordic's chrome red, back its online icon ([09bad6b](https://github.com/klbsjpolp/skip-bo/commit/09bad6bca2a8556c63505f09d3639330e127b59e))
* **web:** drop a legacy theme the migration cannot rewrite ([fcf3023](https://github.com/klbsjpolp/skip-bo/commit/fcf302316adadf0965de9d86aaf1e20c4d8f9e3a))

## [3.5.0](https://github.com/klbsjpolp/skip-bo/compare/v3.4.0...v3.5.0) (2026-12-15)

### Features

* **web:** replace the Bonbon theme with Memphis ([32c62a2](https://github.com/klbsjpolp/skip-bo/commit/32c62a28d36706d07b8956d4fccaf235bf88559d))

### Bug Fixes

* **web:** 5px Memphis shadows on every phone zone, Jost 400/600 ([d64a32b](https://github.com/klbsjpolp/skip-bo/commit/d64a32b40537f71e1633e5dd146a83a00943266a))
* **web:** keep the focus ring on Memphis buttons ([08742b5](https://github.com/klbsjpolp/skip-bo/commit/08742b5532e6a73181a9625f669f6852c984f2bb))

## [3.4.0](https://github.com/klbsjpolp/skip-bo/compare/v3.3.1...v3.4.0) (2026-12-15)

### Features

* **themes:** draw the Azulejos tiles ([dad9d40](https://github.com/klbsjpolp/skip-bo/commit/dad9d40df88dc212420c660e07c6fead4434f5f1))
* **themes:** turn Papier into Azulejos ([3bd1bcb](https://github.com/klbsjpolp/skip-bo/commit/3bd1bcba635275b06039f7c60acd19fb4397d9b3))

### Bug Fixes

* **themes:** act on the Azulejos review ([1414b1b](https://github.com/klbsjpolp/skip-bo/commit/1414b1b52821f00e065ecadab103c6ad978f1699))
* **web:** let the debug strip wrap on phones ([e42a056](https://github.com/klbsjpolp/skip-bo/commit/e42a056c2ba144c16a82faa82782edbdfadcd4a4))

## [3.3.1](https://github.com/klbsjpolp/skip-bo/compare/v3.3.0...v3.3.1) (2026-12-15)

### Bug Fixes

* **web:** don't show a connected seat as absent ([1879dd1](https://github.com/klbsjpolp/skip-bo/commit/1879dd1b8e4f8cd9faad83eafd52632674a084e6))

## [3.3.0](https://github.com/klbsjpolp/skip-bo/compare/v3.2.0...v3.3.0) (2026-12-13)

### Features

* **web:** give the origami theme a Tanabata story ([178e530](https://github.com/klbsjpolp/skip-bo/commit/178e53013ac8d35a70bf0f9cf99a97890b5be9cd))

## [3.2.0](https://github.com/klbsjpolp/skip-bo/compare/v3.1.0...v3.2.0) (2026-12-13)

### Features

* **themes:** stand the Vitrail board in a sandstone nave ([a4830cf](https://github.com/klbsjpolp/skip-bo/commit/a4830cf49a8e63f6b671262cd5175299e8c1e506))

### Bug Fixes

* **themes:** write the Vitrail nave to a file URL, link its generator ([beab93f](https://github.com/klbsjpolp/skip-bo/commit/beab93f1bc1ba46cec71da4c371b34c211f32266))

## [3.1.0](https://github.com/klbsjpolp/skip-bo/compare/v3.0.0...v3.1.0) (2026-12-13)

### Features

* **themes:** mark Minecraft theme as improved ([d25ef31](https://github.com/klbsjpolp/skip-bo/commit/d25ef31a08e07792936139e64d5de001cd53d934))

## [3.0.0](https://github.com/klbsjpolp/skip-bo/compare/v2.26.3...v3.0.0) (2026-12-11)

### ⚠ BREAKING CHANGES

* **agents:** Skip-Bo 3.0 reworks how a game is set up and replayed.
  Local games are played against 1 to 3 AIs at a chosen difficulty on a
  multi-seat board; online, « Rejouer » becomes a « Revanche » that moves
  the same players to a new room, rooms can be joined from an invite link
  and 3- and 4-player tables get their own board. Game history is stored
  in schema v2 (older records are upgraded when read).

* **agents:** tables now seat 2 to 4 players ([73ade6f](https://github.com/klbsjpolp/skip-bo/commit/73ade6fafa08675366e2b4ce95c17cf3c8ecb9d6))

### Features

* **ai:** add suggestMove to advise the current player ([881ba35](https://github.com/klbsjpolp/skip-bo/commit/881ba35d042d9fa84a1ad803f81cefe72a70e4a0))
* **ai:** make easy and normal difficulties actually weaker ([664ebe9](https://github.com/klbsjpolp/skip-bo/commit/664ebe9950d352b604e80f755f2003affcf3f03e))
* **runtime:** add the rematch invitation relay event ([3156ff6](https://github.com/klbsjpolp/skip-bo/commit/3156ff6c46ce527c691eaa7d21b55de4e1343555))
* **stats:** add a statistics and history dialog to the toolbar ([c6c7ea9](https://github.com/klbsjpolp/skip-bo/commit/c6c7ea9c379180dd7dc0cdc81e0915b2c2fb45ff))
* **stats:** add pure history aggregation and format helpers ([483e7a9](https://github.com/klbsjpolp/skip-bo/commit/483e7a9c7d8b4c72c4d891e8e2b0819023a49cbd))
* **stats:** record viewer seat and AI difficulty per game ([3871fb9](https://github.com/klbsjpolp/skip-bo/commit/3871fb9c6234b4660338d2619cd525a1e3900561))
* **web:** add an « Indice » hint to local games ([d7b703f](https://github.com/klbsjpolp/skip-bo/commit/d7b703f98dc1f0baecbfaeac5d72032e0bbb8da0))
* **web:** choose opponent count and AI difficulty for local games ([7aeab96](https://github.com/klbsjpolp/skip-bo/commit/7aeab96efb0759bf3875ff39476fda28f898558a))
* **web:** multi-seat board for 3 and 4 players ([5686197](https://github.com/klbsjpolp/skip-bo/commit/56861977dfafb9095f0d13e102a259982713f468))
* **web:** offer an online rematch in a new room ([0b1a014](https://github.com/klbsjpolp/skip-bo/commit/0b1a014057312cc491486c245462a3f87ba31d40))
* **web:** scale card flights to and from zoomed seats ([c9217dc](https://github.com/klbsjpolp/skip-bo/commit/c9217dcf0b91cd844d039dd6287607b93d304560))
* **web:** share invite links and join from ?join= ([c412488](https://github.com/klbsjpolp/skip-bo/commit/c412488c4ee68fef93cb4251435bedc8ffd8f003))

### Bug Fixes

* **online:** wait longer for the rematch room and flag a missing host ([b6c5b71](https://github.com/klbsjpolp/skip-bo/commit/b6c5b717bc9139458fc212dae9cfc2c5a84eb4e1))
* **stats:** count pre-difficulty local games as hard ([6350d7c](https://github.com/klbsjpolp/skip-bo/commit/6350d7c9654d30b2398f1e4c61e051a140d9162d))
* **web:** announce status, hints and rematch progress to screen readers ([6ef1121](https://github.com/klbsjpolp/skip-bo/commit/6ef1121b2ca63d2c76de77a59295c0ca9045ea23))
* **web:** fit the toolbar on 375px phones ([b7b2215](https://github.com/klbsjpolp/skip-bo/commit/b7b221587a749aebc80191469f22ae08beb58e98))
* **web:** keep a folded hand mounted for online draw flights ([1d19e1b](https://github.com/klbsjpolp/skip-bo/commit/1d19e1b0c61e16946a2ad95c4f5cdff4ff002e5d))
* **web:** keep the online lobby backdrop heads-up ([4c0332d](https://github.com/klbsjpolp/skip-bo/commit/4c0332d47f62ba7e7984d04e30f9e23418d0152f))
* **web:** save settings on start and trust only host stats ([ce3379e](https://github.com/klbsjpolp/skip-bo/commit/ce3379eefb67f2bce380a572dc6820cab633803f))
* **web:** start each AI seat's turn with its own draw ([629da18](https://github.com/klbsjpolp/skip-bo/commit/629da18571518be7694bb1ab4eb59cee2101ec2d))

## [2.26.3](https://github.com/klbsjpolp/skip-bo/compare/v2.26.2...v2.26.3) (2026-12-11)

## [2.26.2](https://github.com/klbsjpolp/skip-bo/compare/v2.26.1...v2.26.2) (2026-12-11)

## [2.26.1](https://github.com/klbsjpolp/skip-bo/compare/v2.26.0...v2.26.1) (2026-12-11)

## [2.26.0](https://github.com/klbsjpolp/skip-bo/compare/v2.25.0...v2.26.0) (2026-12-11)

### Features

* **glass:** badge Vitrail as new instead of improved ([ada6bff](https://github.com/klbsjpolp/skip-bo/commit/ada6bffc539a2ca221738cc19c196036059622ac))
* **minecraft:** emerald turn frame, hotbar selection, GUI dialog ([557da6b](https://github.com/klbsjpolp/skip-bo/commit/557da6b9af459edf38ee52a69cf6d1c0e65a9aa7))

### Bug Fixes

* **minecraft:** keep dialog hover and input text readable ([45e07b2](https://github.com/klbsjpolp/skip-bo/commit/45e07b2a74bf066ee2a4ace2017afd552ec17edf))
* **minecraft:** make the dimmed play-area particles actually dim ([33f7d68](https://github.com/klbsjpolp/skip-bo/commit/33f7d6864a7d7f5d7d4768a78888bd492324dc17))

## [2.25.0](https://github.com/klbsjpolp/skip-bo/compare/v2.24.1...v2.25.0) (2026-12-10)

### Features

* **neon:** card-back tubes strike and light up now and then ([da2a33d](https://github.com/klbsjpolp/skip-bo/commit/da2a33d7f64b30dd7949e6c26ce7d5a7ed87a236))
* **neon:** keep card backs dark in flight ([0fbd105](https://github.com/klbsjpolp/skip-bo/commit/0fbd105ced15029995b5d0f75b7c4d0f62241c80))
* **neon:** keep card-back tubes blinking in flight ([6612f16](https://github.com/klbsjpolp/skip-bo/commit/6612f16ccfc0721c38dbb9bf06d4092a541334e7))
* **neon:** stagger card-back strikes per slot, unevenly ([c501a6d](https://github.com/klbsjpolp/skip-bo/commit/c501a6db48a6299fd2c24c885c811c3ea17f01bc))

### Bug Fixes

* **neon:** hide Skip-Bo corner name during build-pile morph ([e27c6a1](https://github.com/klbsjpolp/skip-bo/commit/e27c6a1d9a564cedac1d67a1e7398e71da2e2e08))

## [2.24.1](https://github.com/klbsjpolp/skip-bo/compare/v2.24.0...v2.24.1) (2026-12-10)

## [2.24.0](https://github.com/klbsjpolp/skip-bo/compare/v2.23.2...v2.24.0) (2026-12-09)

### Features

* **web:** feature Rétro as updated in the theme picker ([6ec89ef](https://github.com/klbsjpolp/skip-bo/commit/6ec89ef03e2c08b2667e00629f150e08935ce6c8))
* **web:** load the Fraunces font for Rétro ([184d989](https://github.com/klbsjpolp/skip-bo/commit/184d989dbf19ec67228216e2e7190d436969274f))
* **web:** restyle Rétro as a 1970s kitchen ([5e8b8bd](https://github.com/klbsjpolp/skip-bo/commit/5e8b8bde2973540bfde411aa70063cea5161ee44))

## [2.23.2](https://github.com/klbsjpolp/skip-bo/compare/v2.23.1...v2.23.2) (2026-12-09)

## [2.23.1](https://github.com/klbsjpolp/skip-bo/compare/v2.23.0...v2.23.1) (2026-12-09)

## [2.23.0](https://github.com/klbsjpolp/skip-bo/compare/v2.22.0...v2.23.0) (2026-12-09)

### Features

* **web:** add riveted sheet-metal Néon card back ([8f2b6d4](https://github.com/klbsjpolp/skip-bo/commit/8f2b6d4518a7351ee45690873f0d946c6b8d406d))
* **web:** draw Néon card digits as lit glass tubes ([8ec19df](https://github.com/klbsjpolp/skip-bo/commit/8ec19df5b06895aaa586ae13d453fa9f8c1237fd)), references [#8d939b](https://github.com/klbsjpolp/skip-bo/issues/8d939b)
* **web:** light up Néon selection, drops and victory ([4021820](https://github.com/klbsjpolp/skip-bo/commit/4021820e3229f131dac99909efdae17eb42637d8))
* **web:** load Tilt Neon and Neonderthaw fonts ([d3e5982](https://github.com/klbsjpolp/skip-bo/commit/d3e5982ec802c271546093536e1f5c5858e8520f))
* **web:** mark Néon as updated in the theme picker ([363860a](https://github.com/klbsjpolp/skip-bo/commit/363860a060ef28c94da8fb147e191729cf7c99d2))
* **web:** restyle Néon as a brick wall at night ([62954f8](https://github.com/klbsjpolp/skip-bo/commit/62954f8b7a795cdf0e6946b2010003a38aae40d1))
* **web:** turn the Néon Skip-Bo into a VACANCY sign ([0ae38b5](https://github.com/klbsjpolp/skip-bo/commit/0ae38b5559cc7f34df7294dce2d85836882616e1))

### Bug Fixes

* **web:** fit the Néon Skip-Bo corner name on phone cards ([3ca4ae4](https://github.com/klbsjpolp/skip-bo/commit/3ca4ae49fd0343e8379143f8021ef5ba5ed26cbc))

## [2.22.0](https://github.com/klbsjpolp/skip-bo/compare/v2.21.0...v2.22.0) (2026-12-09)

### Features

* **game-core:** badge the Minuit theme as updated ([e508e1f](https://github.com/klbsjpolp/skip-bo/commit/e508e1fd418ab6e0032437b417ba796b0d994adb))
* **web:** add zodiac, astrolabe and armillary art for Minuit ([88bfd39](https://github.com/klbsjpolp/skip-bo/commit/88bfd390736367dda732a4d155216958c8038900))
* **web:** turn the Minuit theme into a zodiac star chart ([7ff2e97](https://github.com/klbsjpolp/skip-bo/commit/7ff2e97b3f8c4cf63eed2dd1f49ce00f08ae0e06))

### Bug Fixes

* **web:** soften the Minuit armillary emblem ([f6db43d](https://github.com/klbsjpolp/skip-bo/commit/f6db43d754a3be2299453fa4a1e4bfd98fd04389))

## [2.21.0](https://github.com/klbsjpolp/skip-bo/compare/v2.20.3...v2.21.0) (2026-12-09)

### Features

* **web:** feature the Vitrail theme in the picker ([2ce5cfa](https://github.com/klbsjpolp/skip-bo/commit/2ce5cfa74a8c39af8263c219d8f255ca5b9d0078))
* **web:** glaze every Vitrail card as a leaded window ([b7e494b](https://github.com/klbsjpolp/skip-bo/commit/b7e494bf5cc19086dbf8c8e4124086d97c7ec80e))
* **web:** load Uncial Antiqua for the stained-glass theme ([cbc1bd9](https://github.com/klbsjpolp/skip-bo/commit/cbc1bd9dda18f54876317b144aefaadb99322154))
* **web:** paint card faces as leaded glass panels ([6533a23](https://github.com/klbsjpolp/skip-bo/commit/6533a2396bc5be5fae2607b8380d3179335d1a6a))
* **web:** restyle Verre as a cathedral nave ([8ced45f](https://github.com/klbsjpolp/skip-bo/commit/8ced45fd64a682848d06f7c33f62ff56a3346b0d))

## [2.20.3](https://github.com/klbsjpolp/skip-bo/compare/v2.20.2...v2.20.3) (2026-12-09)

### Bug Fixes

* **web:** reserve count width in vertical pile labels ([363d5fd](https://github.com/klbsjpolp/skip-bo/commit/363d5fd14f04e1b383c5d1dd2caa3af6138d03eb))

## [2.20.2](https://github.com/klbsjpolp/skip-bo/compare/v2.20.1...v2.20.2) (2026-12-09)

## [2.20.1](https://github.com/klbsjpolp/skip-bo/compare/v2.20.0...v2.20.1) (2026-12-09)

## [2.20.0](https://github.com/klbsjpolp/skip-bo/compare/v2.19.3...v2.20.0) (2026-12-09)

### Features

* **themes:** give every theme its card edge ([a1d56cf](https://github.com/klbsjpolp/skip-bo/commit/a1d56cfba552692e5de449739bd05079cd474d94)), references [#c1c3c5](https://github.com/klbsjpolp/skip-bo/issues/c1c3c5) [#f2f2f2](https://github.com/klbsjpolp/skip-bo/issues/f2f2f2)
* **web:** add pure helpers for the card flip slab ([208eb37](https://github.com/klbsjpolp/skip-bo/commit/208eb377f6e7f2d2aa0737873209f69f11c396db))
* **web:** fly a card that changes side as a slab ([282e66b](https://github.com/klbsjpolp/skip-bo/commit/282e66b1efa6654dd1aa344f182d8144ab15ff77))
* **web:** turn a card going face down the other way ([cc5e579](https://github.com/klbsjpolp/skip-bo/commit/cc5e5792467390d27341d7d866f9ac5357bcdbc7))

### Bug Fixes

* **web:** clear iOS top blur only under a tall status bar ([e0efd98](https://github.com/klbsjpolp/skip-bo/commit/e0efd989f66b87b7618967a5afb7db6968fc99a2))
* **web:** kill iOS 27 status-bar blur with a fixed strip ([8233297](https://github.com/klbsjpolp/skip-bo/commit/8233297bc9368ac35809df7880677ea8bcc38b72))
* **web:** make the Remélange's face-down slabs right on origami and a11y ([ea1435a](https://github.com/klbsjpolp/skip-bo/commit/ea1435a5374e553be4cceb3d3c1d055ddc8c0c93))
* **web:** reshuffle Picado card colours for contrast ([1f70d24](https://github.com/klbsjpolp/skip-bo/commit/1f70d24a8c9e0ae7a2cb2e25e47e127a6e25a3f9))
* **web:** shuffle the Pioche once the last Retrait card has landed ([c85c273](https://github.com/klbsjpolp/skip-bo/commit/c85c273d348761d65258c3423e2fc55bfcc3ab8a))

## [2.19.3](https://github.com/klbsjpolp/skip-bo/compare/v2.19.2...v2.19.3) (2026-12-06)

### Bug Fixes

* **web:** reorder Picado card colours for adjacent contrast ([b7f200d](https://github.com/klbsjpolp/skip-bo/commit/b7f200dcca8ff230960aa5e10e3ec21e172b4496))

## [2.19.2](https://github.com/klbsjpolp/skip-bo/compare/v2.19.1...v2.19.2) (2026-12-04)

## [2.19.1](https://github.com/klbsjpolp/skip-bo/compare/v2.19.0...v2.19.1) (2026-12-04)

## [2.19.0](https://github.com/klbsjpolp/skip-bo/compare/v2.18.0...v2.19.0) (2026-12-04)

### Features

* add a Drain deck debug action ([269a58e](https://github.com/klbsjpolp/skip-bo/commit/269a58ecdc6d37ec8d4dd002690d12a31c5dba41))
* **web:** animate the Remélange in online games ([0f33977](https://github.com/klbsjpolp/skip-bo/commit/0f33977767ecbabafe59127d4c6616143729a688))
* **web:** animate the Remélange when the Pioche refills ([983dd8d](https://github.com/klbsjpolp/skip-bo/commit/983dd8d4b85c5fe3d538b134f4682d67b9cb73f0))

### Bug Fixes

* animate the cards the reducer dealt after a reshuffle ([4734447](https://github.com/klbsjpolp/skip-bo/commit/4734447f62271a428f7ce41c60293fdf73224da5))
* **web:** address CodeRabbit review on the Remélange timing ([885f5d9](https://github.com/klbsjpolp/skip-bo/commit/885f5d991b1c75ecda2d0d9a892e24ebbde1785d))
* **web:** key iOS top clearance on a visible status bar ([c912e62](https://github.com/klbsjpolp/skip-bo/commit/c912e62748f32b5f2418d9bd653e192bbda5e0ae))

## [2.18.0](https://github.com/klbsjpolp/skip-bo/compare/v2.17.2...v2.18.0) (2026-12-03)

### Features

* **web:** tuck rarely used themes under an "Autres" section ([34ea8ab](https://github.com/klbsjpolp/skip-bo/commit/34ea8ab29572137e451bf47c29c756b182e258ef))

## [2.17.2](https://github.com/klbsjpolp/skip-bo/compare/v2.17.1...v2.17.2) (2026-12-03)

### Bug Fixes

* **web:** keep the game status message on a single line ([228c56b](https://github.com/klbsjpolp/skip-bo/commit/228c56b2b6e479018950ca5041fbbd340e735584))

## [2.17.1](https://github.com/klbsjpolp/skip-bo/compare/v2.17.0...v2.17.1) (2026-12-03)

### Bug Fixes

* **web:** stop corner numbers jumping when a card lands on a pile ([0df6b26](https://github.com/klbsjpolp/skip-bo/commit/0df6b263b327063fb9df26605668e5eab1a47331))

## [2.17.0](https://github.com/klbsjpolp/skip-bo/compare/v2.16.47...v2.17.0) (2026-12-03)

### Features

* **web:** add the Picado papel-picado theme ([20cede8](https://github.com/klbsjpolp/skip-bo/commit/20cede86ceacc4bc2f2156c6ce4095f8981d912a))

## [2.16.47](https://github.com/klbsjpolp/skip-bo/compare/v2.16.46...v2.16.47) (2026-12-03)

### Bug Fixes

* **web:** limit iOS standalone top clearance to portrait ([5d1a3f5](https://github.com/klbsjpolp/skip-bo/commit/5d1a3f5116fe85c067a8be26374a652dc62ea210))

## [2.16.46](https://github.com/klbsjpolp/skip-bo/compare/v2.16.45...v2.16.46) (2026-12-02)

### Bug Fixes

* **web:** clear the iOS 26 status-bar blur in standalone mode ([7070544](https://github.com/klbsjpolp/skip-bo/commit/70705449805d856cd0357c348d98f59e748de9e5))

## [2.16.45](https://github.com/klbsjpolp/skip-bo/compare/v2.16.44...v2.16.45) (2026-12-02)

### Bug Fixes

* **web:** animate remote opponents by seat, not the isAI flag ([8542cdb](https://github.com/klbsjpolp/skip-bo/commit/8542cdbae5c5ba0944e6dced7646ef4666aaed3c))

## [2.16.44](https://github.com/klbsjpolp/skip-bo/compare/v2.16.43...v2.16.44) (2026-12-02)

### Bug Fixes

* **web:** read seat role from position, not the isAI flag ([a2f6f89](https://github.com/klbsjpolp/skip-bo/commit/a2f6f89ef991382bd8201b4de053239daa6255a9))

## [2.16.43](https://github.com/klbsjpolp/skip-bo/compare/v2.16.42...v2.16.43) (2026-12-01)

### Bug Fixes

* **web:** null the current seat when an optimistic play ends the game ([6acc966](https://github.com/klbsjpolp/skip-bo/commit/6acc9660b6cd532d70380ee06cf55a521ae7e187)), references [#336](https://github.com/klbsjpolp/skip-bo/issues/336)
* **web:** stop optimistic moves dropping room and drag state ([62fc500](https://github.com/klbsjpolp/skip-bo/commit/62fc5006f1b966ac2c5b2ef27dc772d93ac1ab70))

## [2.16.42](https://github.com/klbsjpolp/skip-bo/compare/v2.16.41...v2.16.42) (2026-11-27)

## [2.16.41](https://github.com/klbsjpolp/skip-bo/compare/v2.16.40...v2.16.41) (2026-11-25)

## [2.16.40](https://github.com/klbsjpolp/skip-bo/compare/v2.16.39...v2.16.40) (2026-11-25)

## [2.16.39](https://github.com/klbsjpolp/skip-bo/compare/v2.16.38...v2.16.39) (2026-11-21)

## [2.16.38](https://github.com/klbsjpolp/skip-bo/compare/v2.16.37...v2.16.38) (2026-11-20)

## [2.16.37](https://github.com/klbsjpolp/skip-bo/compare/v2.16.36...v2.16.37) (2026-11-14)

## [2.16.36](https://github.com/klbsjpolp/skip-bo/compare/v2.16.35...v2.16.36) (2026-11-13)

## [2.16.35](https://github.com/klbsjpolp/skip-bo/compare/v2.16.34...v2.16.35) (2026-11-06)

## [2.16.34](https://github.com/klbsjpolp/skip-bo/compare/v2.16.33...v2.16.34) (2026-11-05)

## [2.16.33](https://github.com/klbsjpolp/skip-bo/compare/v2.16.32...v2.16.33) (2026-11-05)

## [2.16.32](https://github.com/klbsjpolp/skip-bo/compare/v2.16.31...v2.16.32) (2026-11-01)

### Bug Fixes

* **web:** title the finished-game event game.completed ([4277955](https://github.com/klbsjpolp/skip-bo/commit/4277955dd4d598dda0f708ecf92bc0382ef7027e))

## [2.16.31](https://github.com/klbsjpolp/skip-bo/compare/v2.16.30...v2.16.31) (2026-11-01)

### Bug Fixes

* **web:** keep every finished game in one sentry issue ([88b2dce](https://github.com/klbsjpolp/skip-bo/commit/88b2dceed757ec1565d9838008b52d664a666abd))

## [2.16.30](https://github.com/klbsjpolp/skip-bo/compare/v2.16.29...v2.16.30) (2026-11-01)

### Bug Fixes

* **ai:** never give up a playable stock card ([3031e5a](https://github.com/klbsjpolp/skip-bo/commit/3031e5a7aadad48676578cd1f23adec8748e0bbb))

## [2.16.29](https://github.com/klbsjpolp/skip-bo/compare/v2.16.28...v2.16.29) (2026-10-30)

## [2.16.28](https://github.com/klbsjpolp/skip-bo/compare/v2.16.27...v2.16.28) (2026-10-30)

## [2.16.27](https://github.com/klbsjpolp/skip-bo/compare/v2.16.26...v2.16.27) (2026-10-25)

## [2.16.26](https://github.com/klbsjpolp/skip-bo/compare/v2.16.25...v2.16.26) (2026-10-25)

## [2.16.25](https://github.com/klbsjpolp/skip-bo/compare/v2.16.24...v2.16.25) (2026-10-24)

## [2.16.24](https://github.com/klbsjpolp/skip-bo/compare/v2.16.23...v2.16.24) (2026-10-23)

## [2.16.23](https://github.com/klbsjpolp/skip-bo/compare/v2.16.22...v2.16.23) (2026-10-23)

## [2.16.22](https://github.com/klbsjpolp/skip-bo/compare/v2.16.21...v2.16.22) (2026-10-23)

## [2.16.21](https://github.com/klbsjpolp/skip-bo/compare/v2.16.20...v2.16.21) (2026-10-17)

## [2.16.20](https://github.com/klbsjpolp/skip-bo/compare/v2.16.19...v2.16.20) (2026-10-17)

## [2.16.19](https://github.com/klbsjpolp/skip-bo/compare/v2.16.18...v2.16.19) (2026-10-16)

## [2.16.18](https://github.com/klbsjpolp/skip-bo/compare/v2.16.17...v2.16.18) (2026-10-16)

## [2.16.17](https://github.com/klbsjpolp/skip-bo/compare/v2.16.16...v2.16.17) (2026-10-16)

### Bug Fixes

* **web:** drop sentry options removed in v11 ([795f99e](https://github.com/klbsjpolp/skip-bo/commit/795f99ef7ca9b2ff4df603b850eeeeafc477d206))

## [2.16.16](https://github.com/klbsjpolp/skip-bo/compare/v2.16.15...v2.16.16) (2026-10-10)

## [2.16.15](https://github.com/klbsjpolp/skip-bo/compare/v2.16.14...v2.16.15) (2026-10-10)

## [2.16.14](https://github.com/klbsjpolp/skip-bo/compare/v2.16.13...v2.16.14) (2026-10-09)

## [2.16.13](https://github.com/klbsjpolp/skip-bo/compare/v2.16.12...v2.16.13) (2026-10-03)

## [2.16.12](https://github.com/klbsjpolp/skip-bo/compare/v2.16.11...v2.16.12) (2026-10-02)

## [2.16.11](https://github.com/klbsjpolp/skip-bo/compare/v2.16.10...v2.16.11) (2026-09-25)

## [2.16.10](https://github.com/klbsjpolp/skip-bo/compare/v2.16.9...v2.16.10) (2026-09-25)

## [2.16.9](https://github.com/klbsjpolp/skip-bo/compare/v2.16.8...v2.16.9) (2026-09-19)

## [2.16.8](https://github.com/klbsjpolp/skip-bo/compare/v2.16.7...v2.16.8) (2026-09-19)

## [2.16.7](https://github.com/klbsjpolp/skip-bo/compare/v2.16.6...v2.16.7) (2026-09-18)
## [2.16.6](https://github.com/klbsjpolp/skip-bo/compare/v2.16.5...v2.16.6) (2026-09-11)
## [2.16.5](https://github.com/klbsjpolp/skip-bo/compare/v2.16.4...v2.16.5) (2026-09-04)
## [2.16.4](https://github.com/klbsjpolp/skip-bo/compare/v2.16.3...v2.16.4) (2026-08-29)
## [2.16.3](https://github.com/klbsjpolp/skip-bo/compare/v2.16.2...v2.16.3) (2026-08-28)
## [2.16.2](https://github.com/klbsjpolp/skip-bo/compare/v2.16.1...v2.16.2) (2026-08-28)
## [2.16.1](https://github.com/klbsjpolp/skip-bo/compare/v2.16.0...v2.16.1) (2026-08-21)
## [2.16.0](https://github.com/klbsjpolp/skip-bo/compare/v2.15.9...v2.16.0) (2026-08-17)

### Features

* **ui:** press feedback, symmetric lift, a11y media queries ([4d1d963](https://github.com/klbsjpolp/skip-bo/commit/4d1d9634c0e391ce8322a0e9232f1be5f2cb7d12))

### Bug Fixes

* **ui:** review follow-ups on the design-polish pass ([503bbac](https://github.com/klbsjpolp/skip-bo/commit/503bbacbd55904914aa278e41b4f57dadaf6faee))
## [2.15.9](https://github.com/klbsjpolp/skip-bo/compare/v2.15.8...v2.15.9) (2026-08-14)
## [2.15.8](https://github.com/klbsjpolp/skip-bo/compare/v2.15.7...v2.15.8) (2026-08-14)
## [2.15.7](https://github.com/klbsjpolp/skip-bo/compare/v2.15.6...v2.15.7) (2026-08-08)

### Bug Fixes

* **web:** drop the card back under the pointer during a drag ([f262719](https://github.com/klbsjpolp/skip-bo/commit/f2627193c682442b94b8e438118cbf05e7a20f55))
## [2.15.6](https://github.com/klbsjpolp/skip-bo/compare/v2.15.5...v2.15.6) (2026-08-08)

### Bug Fixes

* **web:** make card drags reliable on touch devices ([a655be1](https://github.com/klbsjpolp/skip-bo/commit/a655be1651dd1a11a2fec954677b52250183e225))
## [2.15.5](https://github.com/klbsjpolp/skip-bo/compare/v2.15.4...v2.15.5) (2026-08-08)

### Bug Fixes

* **web:** report blocked sw registrations as warnings ([20c703d](https://github.com/klbsjpolp/skip-bo/commit/20c703d559922f2dac0c85930edffd91015d7915))
## [2.15.4](https://github.com/klbsjpolp/skip-bo/compare/v2.15.3...v2.15.4) (2026-08-08)
## [2.15.3](https://github.com/klbsjpolp/skip-bo/compare/v2.15.2...v2.15.3) (2026-08-08)
## [2.15.2](https://github.com/klbsjpolp/skip-bo/compare/v2.15.1...v2.15.2) (2026-08-08)
## [2.15.1](https://github.com/klbsjpolp/skip-bo/compare/v2.15.0...v2.15.1) (2026-08-08)
## [2.15.0](https://github.com/klbsjpolp/skip-bo/compare/v2.14.10...v2.15.0) (2026-08-08)

### Features

* **themes:** remove the NEW badge from the rummy theme ([ccc7045](https://github.com/klbsjpolp/skip-bo/commit/ccc70452e10dc416e54b489daf7460503ba17e7b))
## [2.14.10](https://github.com/klbsjpolp/skip-bo/compare/v2.14.9...v2.14.10) (2026-08-07)

### Bug Fixes

* **web:** relay end-game stats before closing the room ([fdfe1d5](https://github.com/klbsjpolp/skip-bo/commit/fdfe1d5908666c8bcf1c43f0bc1ae854aa365669))
## [2.14.9](https://github.com/klbsjpolp/skip-bo/compare/v2.14.8...v2.14.9) (2026-08-07)
## [2.14.8](https://github.com/klbsjpolp/skip-bo/compare/v2.14.7...v2.14.8) (2026-08-07)
## [2.14.7](https://github.com/klbsjpolp/skip-bo/compare/v2.14.6...v2.14.7) (2026-08-07)
## [2.14.6](https://github.com/klbsjpolp/skip-bo/compare/v2.14.5...v2.14.6) (2026-08-07)
## [2.14.5](https://github.com/klbsjpolp/skip-bo/compare/v2.14.4...v2.14.5) (2026-08-07)
## [2.14.4](https://github.com/klbsjpolp/skip-bo/compare/v2.14.3...v2.14.4) (2026-07-31)
## [2.14.3](https://github.com/klbsjpolp/skip-bo/compare/v2.14.2...v2.14.3) (2026-07-31)
## [2.14.2](https://github.com/klbsjpolp/skip-bo/compare/v2.14.1...v2.14.2) (2026-07-31)
## [2.14.1](https://github.com/klbsjpolp/skip-bo/compare/v2.14.0...v2.14.1) (2026-07-31)
## [2.14.0](https://github.com/klbsjpolp/skip-bo/compare/v2.13.7...v2.14.0) (2026-07-31)

### Features

* **web:** add key hint badges with a two-part reveal ([a623555](https://github.com/klbsjpolp/skip-bo/commit/a623555589b3a1695e41e43f2f249f593145dd3b))
* **web:** add keyboard intent resolver ([9bc465a](https://github.com/klbsjpolp/skip-bo/commit/9bc465a75cc27b7240788554f985054d3c82c8f6))
* **web:** add the ? keyboard cheat sheet ([4833307](https://github.com/klbsjpolp/skip-bo/commit/4833307305417a68b366db6c15c0055378b6582f))
* **web:** enable keyboard play in online games ([5fb60ca](https://github.com/klbsjpolp/skip-bo/commit/5fb60ca6c3e21e58a6c8234b133a5ef6b698700b))
* **web:** play the board from the keyboard ([12aed7d](https://github.com/klbsjpolp/skip-bo/commit/12aed7d5eda3e3782a2c51b91b50adba1583a2b2))
## [2.13.7](https://github.com/klbsjpolp/skip-bo/compare/v2.13.6...v2.13.7) (2026-07-30)
## [2.13.6](https://github.com/klbsjpolp/skip-bo/compare/v2.13.5...v2.13.6) (2026-07-30)

### Bug Fixes

* **ui:** show discard corner numbers on mobile stacks ([06d9a61](https://github.com/klbsjpolp/skip-bo/commit/06d9a612f1d41bc1a867e9b2b634a5cfdec89e77))
* **web:** recover clients stuck below the PWA hard-update floor ([ce5d1db](https://github.com/klbsjpolp/skip-bo/commit/ce5d1dbe955b0808958f2a38e52af49bd875543b))
## [2.13.5](https://github.com/klbsjpolp/skip-bo/compare/v2.13.4...v2.13.5) (2026-07-29)
## [2.13.4](https://github.com/klbsjpolp/skip-bo/compare/v2.13.3...v2.13.4) (2026-07-29)
## [2.13.3](https://github.com/klbsjpolp/skip-bo/compare/v2.13.2...v2.13.3) (2026-07-29)
## [2.13.2](https://github.com/klbsjpolp/skip-bo/compare/v2.13.1...v2.13.2) (2026-07-29)
## [2.13.1](https://github.com/klbsjpolp/skip-bo/compare/v2.13.0...v2.13.1) (2026-07-29)

### Bug Fixes

* **drag:** scope the drag-source mask to the dragged player ([05e3569](https://github.com/klbsjpolp/skip-bo/commit/05e35693d028ae9cacfbfeeae50d93f9c3f73fe0))
* **metro:** keep discard cards' DOM nodes so the wipe runs ([1993dcb](https://github.com/klbsjpolp/skip-bo/commit/1993dcb014d8589a6860fd71d0141809076f2218))
## [2.13.0](https://github.com/klbsjpolp/skip-bo/compare/v2.12.28...v2.13.0) (2026-07-28)

### Features

* **metro:** wipe discard cards down to their corner badge ([3cd9b2a](https://github.com/klbsjpolp/skip-bo/commit/3cd9b2acedda65174ce1c32faa82c6383922b3d8))
## [2.12.28](https://github.com/klbsjpolp/skip-bo/compare/v2.12.27...v2.12.28) (2026-07-26)

### Bug Fixes

* **metro:** show corner number on front discard card, hide "+" behind piles ([cdb45f8](https://github.com/klbsjpolp/skip-bo/commit/cdb45f8d7e2942f8fa3b404747a7b02839167784))
## [2.12.27](https://github.com/klbsjpolp/skip-bo/compare/v2.12.26...v2.12.27) (2026-07-26)
## [2.12.26](https://github.com/klbsjpolp/skip-bo/compare/v2.12.25...v2.12.26) (2026-07-26)
## [2.12.25](https://github.com/klbsjpolp/skip-bo/compare/v2.12.24...v2.12.25) (2026-07-22)

## [2.12.24](https://github.com/klbsjpolp/skip-bo/compare/v2.12.23...v2.12.24) (2026-07-21)

## [2.12.23](https://github.com/klbsjpolp/skip-bo/compare/v2.12.22...v2.12.23) (2026-07-20)


### Bug Fixes

* **web:** fix animated card border and colour flash in rummy theme ([a21513e](https://github.com/klbsjpolp/skip-bo/commit/a21513e24c6adc79730198125059e48d9da1004a))

## [2.12.22](https://github.com/klbsjpolp/skip-bo/compare/v2.12.21...v2.12.22) (2026-07-19)

## [2.12.21](https://github.com/klbsjpolp/skip-bo/compare/v2.12.20...v2.12.21) (2026-07-16)


### Bug Fixes

* pin typescript to ^6.0.3, typescript-eslint 8.64.0 breaks on TS7 ([57814b7](https://github.com/klbsjpolp/skip-bo/commit/57814b74da7c8156d5a34eddd75c4caee576e748))

## [2.12.20](https://github.com/klbsjpolp/skip-bo/compare/v2.12.19...v2.12.20) (2026-07-16)


### Bug Fixes

* **web:** use straight apostrophe in online-multiplayer e2e test ([4f9e9a0](https://github.com/klbsjpolp/skip-bo/commit/4f9e9a09ec2d5f242576ededbf86ab75a4aee38f))

## [2.12.19](https://github.com/klbsjpolp/skip-bo/compare/v2.12.18...v2.12.19) (2026-07-15)

## [2.12.18](https://github.com/klbsjpolp/skip-bo/compare/v2.12.17...v2.12.18) (2026-07-15)


### Bug Fixes

* **web:** refine selected shadow effect in candy.css for improved visibility ([b62c5e1](https://github.com/klbsjpolp/skip-bo/commit/b62c5e126bb41e3ce6ddcb88bab356cb4ea8e922))
* **web:** simplify layout structure in OnlineGameBoard for improved readability ([2e10c01](https://github.com/klbsjpolp/skip-bo/commit/2e10c017626db1f35317ad3ebce0660d7c708127))
* **web:** streamline player name display in OnlineGameBoard for cleaner layout ([68c7670](https://github.com/klbsjpolp/skip-bo/commit/68c767014011c73fab5e1ee61e94ac0db9dea4d5))

## [2.12.17](https://github.com/klbsjpolp/skip-bo/compare/v2.12.16...v2.12.17) (2026-07-11)


### Bug Fixes

* **web:** adjust spacing in layout components for improved UI consistency ([95ebd30](https://github.com/klbsjpolp/skip-bo/commit/95ebd30b6705c86abcba38b9a809391faffb3d07))

## [2.12.16](https://github.com/klbsjpolp/skip-bo/compare/v2.12.15...v2.12.16) (2026-07-11)


### Bug Fixes

* **deps:** dedupe lockfile to drop vulnerable js-yaml 4.1.1 ([2feb87c](https://github.com/klbsjpolp/skip-bo/commit/2feb87cee6c79d45b37500d768b65d0f52e41796))

## [2.12.15](https://github.com/klbsjpolp/skip-bo/compare/v2.12.14...v2.12.15) (2026-07-10)

## [2.12.14](https://github.com/klbsjpolp/skip-bo/compare/v2.12.13...v2.12.14) (2026-07-09)

## [2.12.13](https://github.com/klbsjpolp/skip-bo/compare/v2.12.12...v2.12.13) (2026-07-09)

## [2.12.12](https://github.com/klbsjpolp/skip-bo/compare/v2.12.11...v2.12.12) (2026-07-09)


### Bug Fixes

* **web:** force network refresh when update can't stage a worker ([625629a](https://github.com/klbsjpolp/skip-bo/commit/625629acc400d521c91b84c7b96e5974b2f2b73c))

## [2.12.11](https://github.com/klbsjpolp/skip-bo/compare/v2.12.10...v2.12.11) (2026-07-07)

## [2.12.10](https://github.com/klbsjpolp/skip-bo/compare/v2.12.9...v2.12.10) (2026-07-07)

## [2.12.9](https://github.com/klbsjpolp/skip-bo/compare/v2.12.8...v2.12.9) (2026-07-05)


### Bug Fixes

* **web:** tone down paper theme's card-move brighten filter ([3efaa5e](https://github.com/klbsjpolp/skip-bo/commit/3efaa5efa44dfea15e3aa8e92cc311a4deec6cd5)), closes [#fbf6e7](https://github.com/klbsjpolp/skip-bo/issues/fbf6e7)

## [2.12.8](https://github.com/klbsjpolp/skip-bo/compare/v2.12.7...v2.12.8) (2026-07-03)


### Bug Fixes

* **web:** align duration pausing with per-player play time by mode ([1a16a94](https://github.com/klbsjpolp/skip-bo/commit/1a16a9403b6ff2f2346ba9a8c3c44c4ade70a643))

## [2.12.7](https://github.com/klbsjpolp/skip-bo/compare/v2.12.6...v2.12.7) (2026-07-02)

## [2.12.6](https://github.com/klbsjpolp/skip-bo/compare/v2.12.5...v2.12.6) (2026-07-02)


### Bug Fixes

* **web:** stop reloading for updates while the lobby dialog is open ([3fa2f4f](https://github.com/klbsjpolp/skip-bo/commit/3fa2f4f88fdc0f6a16416ce3aa13b453c2faa4a7))

## [2.12.5](https://github.com/klbsjpolp/skip-bo/compare/v2.12.4...v2.12.5) (2026-07-01)


### Bug Fixes

* **web:** skip stale view echoes for optimistic guest moves ([a4d118c](https://github.com/klbsjpolp/skip-bo/commit/a4d118c376549ceb2c259d707892da8e8fec01ba))

## [2.12.4](https://github.com/klbsjpolp/skip-bo/compare/v2.12.3...v2.12.4) (2026-07-01)

## [2.12.3](https://github.com/klbsjpolp/skip-bo/compare/v2.12.2...v2.12.3) (2026-07-01)


### Bug Fixes

* prevent empty-card flash on discard-into-empty-pile animation ([07b12c6](https://github.com/klbsjpolp/skip-bo/commit/07b12c66babb11f7a445be3b8673c8cd114fe0c0))
* **web:** make online endgame stats host-authoritative ([d8bd943](https://github.com/klbsjpolp/skip-bo/commit/d8bd94371f9d53a9dbcb81437ac79b0001b34b70))

## [2.12.2](https://github.com/klbsjpolp/skip-bo/compare/v2.12.1...v2.12.2) (2026-07-01)


### Bug Fixes

* **web:** record online stats from real view, not placeholder ([6498541](https://github.com/klbsjpolp/skip-bo/commit/6498541e5345125a6b79a26829bcf4de345eefcf))

## [2.12.1](https://github.com/klbsjpolp/skip-bo/compare/v2.12.0...v2.12.1) (2026-06-29)

## [2.12.0](https://github.com/klbsjpolp/skip-bo/compare/v2.11.0...v2.12.0) (2026-06-28)


### Features

* **web:** add game-stats core, history, and Sentry reporting ([2660666](https://github.com/klbsjpolp/skip-bo/commit/26606669430a453d9d2c02a3cabb492964f1bb98))
* **web:** record game stats and show a victory-screen summary ([2f10957](https://github.com/klbsjpolp/skip-bo/commit/2f1095741950efb04038122e005ae5982d67638e))

## [2.11.0](https://github.com/klbsjpolp/skip-bo/compare/v2.10.6...v2.11.0) (2026-06-27)


### Features

* **web:** replace update dot with "Mettre à jour" button ([215068f](https://github.com/klbsjpolp/skip-bo/commit/215068f9dde5a0557edab6061cf70b070716426b))

## [2.10.6](https://github.com/klbsjpolp/skip-bo/compare/v2.10.5...v2.10.6) (2026-06-25)


### Bug Fixes

* **web:** recover from stale code-split chunk load failures ([cb70fdd](https://github.com/klbsjpolp/skip-bo/commit/cb70fdd0638e572b1e45bf47dc0df7b6dfdbc853))

## [2.10.5](https://github.com/klbsjpolp/skip-bo/compare/v2.10.4...v2.10.5) (2026-06-25)

## [2.10.4](https://github.com/klbsjpolp/skip-bo/compare/v2.10.3...v2.10.4) (2026-06-25)

## [2.10.3](https://github.com/klbsjpolp/skip-bo/compare/v2.10.2...v2.10.3) (2026-06-25)

## [2.10.2](https://github.com/klbsjpolp/skip-bo/compare/v2.10.1...v2.10.2) (2026-06-25)


### Bug Fixes

* **game-core:** scale deck size to avoid early draw-pile depletion ([dde0bc5](https://github.com/klbsjpolp/skip-bo/commit/dde0bc5dbf0a35ee5bba7c743dd1fd553f3e95da))

## [2.10.1](https://github.com/klbsjpolp/skip-bo/compare/v2.10.0...v2.10.1) (2026-06-24)

## [2.10.0](https://github.com/klbsjpolp/skip-bo/compare/v2.9.0...v2.10.0) (2026-06-24)


### Features

* **web:** add Rummy theme as new default ([a28d0c3](https://github.com/klbsjpolp/skip-bo/commit/a28d0c3980b303bb70e4d185b3e744c90a5c1d30))
* **web:** make Rummy a dark theme with corner stars ([8c29b58](https://github.com/klbsjpolp/skip-bo/commit/8c29b5893b72317d0d65d88d1c743ec97736ba03))
* **web:** make Rummy drag star-burst follow the ghost card ([588b557](https://github.com/klbsjpolp/skip-bo/commit/588b557219de44d2d38e3d37b98524b6d7633095))
* **web:** play Rummy select star-burst when a drag begins ([cbe5d55](https://github.com/klbsjpolp/skip-bo/commit/cbe5d554c31ce3eecdcd7cd808f4079204b3bbbb))


### Bug Fixes

* **web:** hide Rummy corner numbers on the drag-source card ([66852d7](https://github.com/klbsjpolp/skip-bo/commit/66852d70ecb3ae7ae4159b0327d5cab699e42dd8))
* **web:** keep Rummy Skip-Bo morph layers absolute on build piles ([ecc53a6](https://github.com/klbsjpolp/skip-bo/commit/ecc53a699e4813f95970b8993ed3515c13c5dd57))
* **web:** light Rummy build-pile star on drag start, not just hover ([0eb8296](https://github.com/klbsjpolp/skip-bo/commit/0eb8296dc23f6ffa9f8eb34f5fb020fba2bb3d74))
* **web:** light up Rummy empty-pile star outline when aimed at ([8778250](https://github.com/klbsjpolp/skip-bo/commit/8778250fd378aa97408807f3af7d6fcb41dc072a))
* **web:** show white card border on Rummy build/retrait piles ([131c073](https://github.com/klbsjpolp/skip-bo/commit/131c073c505c1126fc536a8a5c2901e12c2552a1))

## [2.9.0](https://github.com/klbsjpolp/skip-bo/compare/v2.8.1...v2.9.0) (2026-06-19)


### Features

* **web:** redesign app icon as a 5-card Skip-Bo fan ([b723b1d](https://github.com/klbsjpolp/skip-bo/commit/b723b1d5637ec29d2b38bf2c935b0ad1186c84e1))

## [2.8.1](https://github.com/klbsjpolp/skip-bo/compare/v2.8.0...v2.8.1) (2026-06-19)


### Bug Fixes

* **web:** apply pending update at safe game state, not on a timer ([516ca8d](https://github.com/klbsjpolp/skip-bo/commit/516ca8d8244180fcf1ec931791cdfb58a2730384))
* **web:** write soft-update guard only when the reload actually fires ([c06dd87](https://github.com/klbsjpolp/skip-bo/commit/c06dd87f663217154a42fc0119ff9f7a3f489c3c))

## [2.8.0](https://github.com/klbsjpolp/skip-bo/compare/v2.7.1...v2.8.0) (2026-06-18)


### Features

* **web:** add F1 team logos to card corners ([7198361](https://github.com/klbsjpolp/skip-bo/commit/71983612daff8b1f443f3893cff232cf1319fde0))

## [2.7.1](https://github.com/klbsjpolp/skip-bo/compare/v2.7.0...v2.7.1) (2026-06-17)

## [2.7.0](https://github.com/klbsjpolp/skip-bo/compare/v2.6.1...v2.7.0) (2026-06-17)


### Features

* **web:** warm ivory cinema theme and clearer F1 card edges ([8545b46](https://github.com/klbsjpolp/skip-bo/commit/8545b46e058e9baa9ce1895e07142164af06c6cd))


### Bug Fixes

* **web:** adjust dialog close button size for consistency and alignment ([331049f](https://github.com/klbsjpolp/skip-bo/commit/331049f2010b8f6ce8e3191862d0c5edc643e629))
* **web:** align dialog close button size and update theme-specific styles ([c948a48](https://github.com/klbsjpolp/skip-bo/commit/c948a4865de92cc1301b2b526d4b8351b5afe23d))
* **web:** format f1.css and refresh F1 + switcher visual baselines ([914af18](https://github.com/klbsjpolp/skip-bo/commit/914af188366bf0ef8f46ebc6f48fb47233f8a216))

## [2.6.1](https://github.com/klbsjpolp/skip-bo/compare/v2.6.0...v2.6.1) (2026-06-15)

## [2.6.0](https://github.com/klbsjpolp/skip-bo/compare/v2.5.1...v2.6.0) (2026-06-15)


### Features

* **web:** add Formule 1 theme ([710af7b](https://github.com/klbsjpolp/skip-bo/commit/710af7bbdc5d154e4f374953398f3cc5dff87deb))


### Bug Fixes

* **web:** keep pre-completion backdrop until completing play lands ([ebc3cbd](https://github.com/klbsjpolp/skip-bo/commit/ebc3cbde17440cd9b02d8d93ab6794e59e30367f))

## [2.5.1](https://github.com/klbsjpolp/skip-bo/compare/v2.5.0...v2.5.1) (2026-06-14)


### Bug Fixes

* **web:** record theme usage as standalone spans with real duration ([e057892](https://github.com/klbsjpolp/skip-bo/commit/e057892ce80f8f28e60e9356fca048eb62e086a3))

## [2.5.0](https://github.com/klbsjpolp/skip-bo/compare/v2.4.0...v2.5.0) (2026-06-14)


### Features

* **web:** track per-theme usage time via Sentry spans ([734494a](https://github.com/klbsjpolp/skip-bo/commit/734494ad50c53d1637982c10f19f5133d0fa1f7b))

## [2.4.0](https://github.com/klbsjpolp/skip-bo/compare/v2.3.0...v2.4.0) (2026-06-13)


### Features

* **web:** auto-apply pending PWA update on launch in local mode ([4706a3d](https://github.com/klbsjpolp/skip-bo/commit/4706a3dc0b3b55f9d8e8ca4b7a163838a266aa69))

## [2.3.0](https://github.com/klbsjpolp/skip-bo/compare/v2.2.0...v2.3.0) (2026-06-13)


### Features

* **theme-cinema:** camera empty-card icon and turn cue mark ([eb38f20](https://github.com/klbsjpolp/skip-bo/commit/eb38f201864e95916b8abe8f2ea6fc908d851ab9))

## [2.2.0](https://github.com/klbsjpolp/skip-bo/compare/v2.1.1...v2.2.0) (2026-06-13)


### Features

* **web:** add Nouveau badge for cinema theme in switcher ([d63915d](https://github.com/klbsjpolp/skip-bo/commit/d63915d7d7c7334a9b071fe0f13bab47d531c326))


### Bug Fixes

* **deps:** bump tmp override to >=0.2.6 (CVE-2026-44705) ([d2f2cf7](https://github.com/klbsjpolp/skip-bo/commit/d2f2cf75ddec05b75c08f2bd25edae44119a5b2c))

## [2.1.1](https://github.com/klbsjpolp/skip-bo/compare/v2.1.0...v2.1.1) (2026-06-13)


### Bug Fixes

* **game-core:** consolidate refill/validation logic, fix README drift ([27ea5ad](https://github.com/klbsjpolp/skip-bo/commit/27ea5ad51e85beed105eb4c3cee4452d8a3f9ffa))

## [2.1.0](https://github.com/klbsjpolp/skip-bo/compare/v2.0.2...v2.1.0) (2026-06-13)


### Features

* **web:** academy-leader countdown faces for cinema cards ([5aea84f](https://github.com/klbsjpolp/skip-bo/commit/5aea84fe07d323933d1c949b89efb4aef6795fcc))
* **web:** add Cinéma muet silent-film monochrome theme ([ce2eae5](https://github.com/klbsjpolp/skip-bo/commit/ce2eae57e32d4b0141d63399fbe5c64d445008b2))
* **web:** add swaying searchlights to the cinema theme ([faca7dc](https://github.com/klbsjpolp/skip-bo/commit/faca7dcdf45c8664adf96600eca06f246f54e7fc))
* **web:** skip-bo as a countdown-at-zero card in cinema theme ([5d6ed9e](https://github.com/klbsjpolp/skip-bo/commit/5d6ed9e1d397db44886e727011b3908c49e9f76c))
* **web:** skip-bo printed in nitrate like the numbered cards ([c4c8033](https://github.com/klbsjpolp/skip-bo/commit/c4c803320bd9d7e34ea641982dccb6cbe07da80a))

## [2.0.2](https://github.com/klbsjpolp/skip-bo/compare/v2.0.1...v2.0.2) (2026-06-07)

## [2.0.1](https://github.com/klbsjpolp/skip-bo/compare/v2.0.0...v2.0.1) (2026-06-07)

## [2.0.0](https://github.com/klbsjpolp/skip-bo/compare/v1.43.7...v2.0.0) (2026-06-05)


### ⚠ BREAKING CHANGES

* PROTOCOL_VERSION is 2. Operators must bump the
PWA_MINIMUM_SUPPORTED_VERSION repo variable at deploy so v1 PWA clients hard-update;
v1 clients are otherwise rejected at auth (HTTP 426).

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
* **web:** requires the relay server (PROTOCOL_VERSION 2).

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
* **realtime-api:** the WebSocket protocol is replaced (relay/setTurn/snapshot/endGame
instead of action/snapshot). PROTOCOL_VERSION is 2; v1 clients are rejected at auth.

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>

* **realtime-api:** rewrite server as a game-agnostic relay ([4d21bfa](https://github.com/klbsjpolp/skip-bo/commit/4d21bfacaae47133aade2bd4c2ab546064e00dbc))
* remove multiplayer-protocol; retarget tooling and docs to the relay model ([0c647b8](https://github.com/klbsjpolp/skip-bo/commit/0c647b88a925076fcbc2ce90aee49e6da07dd3ca))
* **web:** host-authoritative online client ([0ef74a5](https://github.com/klbsjpolp/skip-bo/commit/0ef74a53616360ccd247e2a97a7456cc8c719d2e))


### Features

* **realtime-core:** add game-agnostic relay protocol package ([5d3f1bd](https://github.com/klbsjpolp/skip-bo/commit/5d3f1bd26a3748f3df3ccf0e5fbe2c9163c4d7ce))
* **skipbo-runtime:** add host-authoritative Skip-Bo runtime ([ef8c9dd](https://github.com/klbsjpolp/skip-bo/commit/ef8c9dd2efe2e1538f509bab603af7ec223b8e5b))


### Bug Fixes

* **web:** delay next-player draw until the local discard animation ends ([a62f206](https://github.com/klbsjpolp/skip-bo/commit/a62f206fa9a7a7e2187ac92c9878585e7ea4fb82))

## [1.43.7](https://github.com/klbsjpolp/skip-bo/compare/v1.43.6...v1.43.7) (2026-06-05)


### Bug Fixes

* **neon:** seamless background grid loop ([ce9d150](https://github.com/klbsjpolp/skip-bo/commit/ce9d150a06aadd88b0b940c2380bcd4361e199d8))

## [1.43.6](https://github.com/klbsjpolp/skip-bo/compare/v1.43.5...v1.43.6) (2026-05-31)

## [1.43.5](https://github.com/klbsjpolp/skip-bo/compare/v1.43.4...v1.43.5) (2026-05-31)

## [1.43.4](https://github.com/klbsjpolp/skip-bo/compare/v1.43.3...v1.43.4) (2026-05-31)


### Bug Fixes

* **web:** reset neon stock glow by remounting card on value change ([3850369](https://github.com/klbsjpolp/skip-bo/commit/38503694f38b17081d310543ae2b7178919c0d8b))

## [1.43.3](https://github.com/klbsjpolp/skip-bo/compare/v1.43.2...v1.43.3) (2026-05-30)


### Bug Fixes

* **coverage:** drop invalid all:true coverage option ([786eca1](https://github.com/klbsjpolp/skip-bo/commit/786eca18b9741b4ecaf410f3fa1d636cf076ab3c))

## [1.43.2](https://github.com/klbsjpolp/skip-bo/compare/v1.43.1...v1.43.2) (2026-05-30)


### Bug Fixes

* **web:** don't block local New Game when soft update can't apply ([917be55](https://github.com/klbsjpolp/skip-bo/commit/917be5520475c1cd8b25b300aba4ca5efef0aa17))
* **web:** harden PWA auto-update for local games and victory screens ([559e2cf](https://github.com/klbsjpolp/skip-bo/commit/559e2cfd2476e983056a12573f23cb136e1be6b5))

## [1.43.1](https://github.com/klbsjpolp/skip-bo/compare/v1.43.0...v1.43.1) (2026-05-29)

## [1.43.0](https://github.com/klbsjpolp/skip-bo/compare/v1.42.0...v1.43.0) (2026-05-29)


### Features

* **web:** apply PWA updates automatically at safe moments ([f872938](https://github.com/klbsjpolp/skip-bo/commit/f87293851c380c5f5ab97c42123bf5cc38509ec5))


### Bug Fixes

* **web:** show version dot when update is pending, not when idle ([f860aa6](https://github.com/klbsjpolp/skip-bo/commit/f860aa6942803415227c78ec2d66827a5095cd7e))

## [1.42.0](https://github.com/klbsjpolp/skip-bo/compare/v1.41.0...v1.42.0) (2026-05-29)


### Features

* add clear stock pile debug buttons ([c5adb02](https://github.com/klbsjpolp/skip-bo/commit/c5adb02d5c39c7b70d1ed6c650f80b2c9646699c))

## [1.41.0](https://github.com/klbsjpolp/skip-bo/compare/v1.40.2...v1.41.0) (2026-05-28)


### Features

* **game-core:** introduce selectors layer ([9bf9d7c](https://github.com/klbsjpolp/skip-bo/commit/9bf9d7c949292d7f568ca98a80aca9069bd5caae))
* **protocol:** introduce explicit PROTOCOL_VERSION handshake ([4cab8f3](https://github.com/klbsjpolp/skip-bo/commit/4cab8f3c6ab22f214ee95420e8d57e7d6aef867e))


### Bug Fixes

* **protocol:** make version gate enforceable when MIN bumps past 1 ([14e5f30](https://github.com/klbsjpolp/skip-bo/commit/14e5f303f6b27dc0af6101cc445d63a61d9094bd))

## [1.40.2](https://github.com/klbsjpolp/skip-bo/compare/v1.40.1...v1.40.2) (2026-05-28)


### Bug Fixes

* **web:** hug discard-pile-stack height to its top card ([bd7c6e0](https://github.com/klbsjpolp/skip-bo/commit/bd7c6e08254f2752db8fd6020c6468d287cbb95e))

## [1.40.1](https://github.com/klbsjpolp/skip-bo/compare/v1.40.0...v1.40.1) (2026-05-26)


### Bug Fixes

* **card:** show buried corner number when top of pile is a Skip-Bo ([48b76b6](https://github.com/klbsjpolp/skip-bo/commit/48b76b6bf1768c8fef7193bd0300e5538b9264fe))
* **theme-metro:** keep Skip-Bo visible when stacked under numbered cards ([e53c064](https://github.com/klbsjpolp/skip-bo/commit/e53c0648e4beec26b9d9b490d87563f22d9c0079))
* **theme-metro:** show Skip-Bo card on top of discard piles ([037e896](https://github.com/klbsjpolp/skip-bo/commit/037e896af6ebffcfc66c0269ae5de20364a379a4))
* **theme-metro:** use default stacked-card layout on discard piles ([7fba249](https://github.com/klbsjpolp/skip-bo/commit/7fba24982300d5d8c425c3abc5046f310854bdde))

## [1.40.0](https://github.com/klbsjpolp/skip-bo/compare/v1.39.0...v1.40.0) (2026-05-25)


### Features

* **wool:** update card group color and refine selected border style ([62b9734](https://github.com/klbsjpolp/skip-bo/commit/62b973409dc9038e65f0bca9bd6e5b10788cbd54))

## [1.39.0](https://github.com/klbsjpolp/skip-bo/compare/v1.38.0...v1.39.0) (2026-05-25)


### Features

* **debug:** add button to fill hand with Skip-Bo cards ([61da895](https://github.com/klbsjpolp/skip-bo/commit/61da89583f178cf5b49fcb2e7bbf833718445ceb))


### Bug Fixes

* **drag:** allow dragging Skip-Bo wildcard onto discard piles ([6ff94cb](https://github.com/klbsjpolp/skip-bo/commit/6ff94cbdf430727f345316b7c65ef19adb13dc2b))
* **release:** drop explicit conventionalcommits preset ([b526c8d](https://github.com/klbsjpolp/skip-bo/commit/b526c8d7a29da9ee511aac4204bdabf40bc1863d))

# [1.38.0](https://github.com/klbsjpolp/skip-bo/compare/v1.37.9...v1.38.0) (2026-05-23)


### Features

* **glass:** engrave card numbers and stabilize backdrop blur ([1b2f6de](https://github.com/klbsjpolp/skip-bo/commit/1b2f6deb1774f91cb7a8c5e076b93f0289091b1f))



## [1.37.9](https://github.com/klbsjpolp/skip-bo/compare/v1.37.8...v1.37.9) (2026-05-23)


### Bug Fixes

* **theme:** make active-player ring visible in wool theme ([c7c5c65](https://github.com/klbsjpolp/skip-bo/commit/c7c5c658158c87674e5e63edebfad0bebf9673e4)), closes [#c9c9c9](https://github.com/klbsjpolp/skip-bo/issues/c9c9c9)



## [1.37.8](https://github.com/klbsjpolp/skip-bo/compare/v1.37.7...v1.37.8) (2026-05-23)


### Bug Fixes

* **web:** land discard animation on empty pile placeholder center ([298bb60](https://github.com/klbsjpolp/skip-bo/commit/298bb603ec1ea2edd35c042d9743011589d6c86a))



## [1.37.7](https://github.com/klbsjpolp/skip-bo/compare/v1.37.6...v1.37.7) (2026-05-23)



## [1.37.6](https://github.com/klbsjpolp/skip-bo/compare/v1.37.5...v1.37.6) (2026-05-22)



## [1.37.5](https://github.com/klbsjpolp/skip-bo/compare/v1.37.4...v1.37.5) (2026-05-22)



## [1.37.4](https://github.com/klbsjpolp/skip-bo/compare/v1.37.3...v1.37.4) (2026-05-22)


### Bug Fixes

* **web:** batch opponent animations to remove play/completion race ([64f96d5](https://github.com/klbsjpolp/skip-bo/commit/64f96d5d8569a101f68443829f2aa3dc1e64cfa3))



## [1.37.3](https://github.com/klbsjpolp/skip-bo/compare/v1.37.2...v1.37.3) (2026-05-21)



## [1.37.2](https://github.com/klbsjpolp/skip-bo/compare/v1.37.1...v1.37.2) (2026-05-20)


### Bug Fixes

* **web:** mask just-completed 12 on retreat pile during play animation ([d922088](https://github.com/klbsjpolp/skip-bo/commit/d9220889f664b3fc20a2cecb0ddaa3845678b061))



## [1.37.1](https://github.com/klbsjpolp/skip-bo/compare/v1.37.0...v1.37.1) (2026-05-20)


### Bug Fixes

* **web:** keep deck back visible during staggered draw animations ([c6ac3b9](https://github.com/klbsjpolp/skip-bo/commit/c6ac3b98fba9e3cc0e864d2a67fb00f635a53bc9))



# [1.37.0](https://github.com/klbsjpolp/skip-bo/compare/v1.36.3...v1.37.0) (2026-05-18)


### Features

* **settings:** add new Bash commands to settings.json ([2514bf6](https://github.com/klbsjpolp/skip-bo/commit/2514bf614ae2e3e24e6b87f4b40d8135c6f19e44))



## [1.36.3](https://github.com/klbsjpolp/skip-bo/compare/v1.36.2...v1.36.3) (2026-05-18)


### Bug Fixes

* **web:** guard drag swallow-timer against jsdom teardown ([585785f](https://github.com/klbsjpolp/skip-bo/commit/585785f1070aee5546b34552313a75c9b4248577))



## [1.36.2](https://github.com/klbsjpolp/skip-bo/compare/v1.36.1...v1.36.2) (2026-05-18)



## [1.36.1](https://github.com/klbsjpolp/skip-bo/compare/v1.36.0...v1.36.1) (2026-05-18)



# [1.36.0](https://github.com/klbsjpolp/skip-bo/compare/v1.35.0...v1.36.0) (2026-05-18)


### Features

* **css:** simplify card corner styling and hover states in metro theme ([0b88053](https://github.com/klbsjpolp/skip-bo/commit/0b88053fc68ed3d5e49bd1c51d8f542a99890f90))



# [1.35.0](https://github.com/klbsjpolp/skip-bo/compare/v1.34.0...v1.35.0) (2026-05-18)


### Features

* **game-core:** allow discarding Skip-Bo cards per official rules ([3e1921e](https://github.com/klbsjpolp/skip-bo/commit/3e1921e6ab03ebc269638be1c1b6d7142e1fff73))



# [1.34.0](https://github.com/klbsjpolp/skip-bo/compare/v1.33.9...v1.34.0) (2026-05-17)


### Features

* **web:** add countdown-dot progress ladder to retro-space cards ([5c64e95](https://github.com/klbsjpolp/skip-bo/commit/5c64e9563bb22524639d6fa96639b88ff374360a))



## [1.33.9](https://github.com/klbsjpolp/skip-bo/compare/v1.33.8...v1.33.9) (2026-05-17)



## [1.33.8](https://github.com/klbsjpolp/skip-bo/compare/v1.33.7...v1.33.8) (2026-05-17)


### Bug Fixes

* **web:** allow drag-and-drop on unselected cards in multiplayer ([e03978e](https://github.com/klbsjpolp/skip-bo/commit/e03978eda422ef014dd37d78570cc4bc81b712a3))



## [1.33.7](https://github.com/klbsjpolp/skip-bo/compare/v1.33.6...v1.33.7) (2026-05-17)


### Bug Fixes

* **retro-space:** fix rocket SVG geometry to match original CSS shape ([fde176c](https://github.com/klbsjpolp/skip-bo/commit/fde176c476946001d8fcea00bfb27b378d18b0dd))
* **web:** use CSSProperties cast for --card-rotate inline style ([f02ed6a](https://github.com/klbsjpolp/skip-bo/commit/f02ed6aa6e172c1e6cb1d7271148d32767e02e6f))



## [1.33.6](https://github.com/klbsjpolp/skip-bo/compare/v1.33.5...v1.33.6) (2026-05-16)



## [1.33.5](https://github.com/klbsjpolp/skip-bo/compare/v1.33.4...v1.33.5) (2026-05-16)



## [1.33.4](https://github.com/klbsjpolp/skip-bo/compare/v1.33.3...v1.33.4) (2026-05-16)



## [1.33.3](https://github.com/klbsjpolp/skip-bo/compare/v1.33.2...v1.33.3) (2026-05-16)



## [1.33.2](https://github.com/klbsjpolp/skip-bo/compare/v1.33.1...v1.33.2) (2026-05-16)



## [1.33.1](https://github.com/klbsjpolp/skip-bo/compare/v1.33.0...v1.33.1) (2026-05-16)



# [1.33.0](https://github.com/klbsjpolp/skip-bo/compare/v1.32.11...v1.33.0) (2026-05-16)


### Features

* **theme:** rework rainbow theme with stormy back and gradients ([421f1be](https://github.com/klbsjpolp/skip-bo/commit/421f1be2a4936376c620e71b915a65074f096c92))



## [1.32.11](https://github.com/klbsjpolp/skip-bo/compare/v1.32.10...v1.32.11) (2026-05-16)



## [1.32.10](https://github.com/klbsjpolp/skip-bo/compare/v1.32.9...v1.32.10) (2026-05-16)



## [1.32.9](https://github.com/klbsjpolp/skip-bo/compare/v1.32.8...v1.32.9) (2026-05-15)



## [1.32.8](https://github.com/klbsjpolp/skip-bo/compare/v1.32.7...v1.32.8) (2026-05-15)



## [1.32.7](https://github.com/klbsjpolp/skip-bo/compare/v1.32.6...v1.32.7) (2026-05-15)



## [1.32.6](https://github.com/klbsjpolp/skip-bo/compare/v1.32.5...v1.32.6) (2026-05-15)


### Bug Fixes

* **web:** ensure synchronous face swap during card flip transition ([caf56cd](https://github.com/klbsjpolp/skip-bo/commit/caf56cd61792d51a8d49fa6c0a99672ac7d73b68))



## [1.32.5](https://github.com/klbsjpolp/skip-bo/compare/v1.32.4...v1.32.5) (2026-05-13)



## [1.32.4](https://github.com/klbsjpolp/skip-bo/compare/v1.32.3...v1.32.4) (2026-05-09)



## [1.32.3](https://github.com/klbsjpolp/skip-bo/compare/v1.32.2...v1.32.3) (2026-05-09)


### Reverts

* drop Sentry boot test message ([03030bf](https://github.com/klbsjpolp/skip-bo/commit/03030bfddd48f06453568430d011f0b213392604))



## [1.32.2](https://github.com/klbsjpolp/skip-bo/compare/v1.32.1...v1.32.2) (2026-05-09)



## [1.32.1](https://github.com/klbsjpolp/skip-bo/compare/v1.32.0...v1.32.1) (2026-05-09)



# [1.32.0](https://github.com/klbsjpolp/skip-bo/compare/v1.31.7...v1.32.0) (2026-05-09)


### Bug Fixes

* **web:** pass actorRef to `useSkipBoGame` and hide pile label for cards ([637447f](https://github.com/klbsjpolp/skip-bo/commit/637447ff9844378b2bb261478299ebea873ce214))
* **web:** restore actorRef to selectCard useCallback deps ([55e4fcd](https://github.com/klbsjpolp/skip-bo/commit/55e4fcd4b1f09311f9dc0c4f13410b8ae5873a85))
* **web:** sync stateRef to handle synchronous card actions properly ([225587b](https://github.com/klbsjpolp/skip-bo/commit/225587ba0d448e7f519b340a2e200513fd8329d9))


### Features

* **web:** implement drag-and-drop with animated card transitions ([5dbea45](https://github.com/klbsjpolp/skip-bo/commit/5dbea459829bbe728d5282c84d74079bf7b36097))



## [1.31.7](https://github.com/klbsjpolp/skip-bo/compare/v1.31.6...v1.31.7) (2026-05-08)


### Bug Fixes

* **ui:** preserve safe-area gutters when Radix portals lock scroll ([38b9284](https://github.com/klbsjpolp/skip-bo/commit/38b92846a30689cb4e34dd17bbbecddf6b5f927b))



## [1.31.6](https://github.com/klbsjpolp/skip-bo/compare/v1.31.5...v1.31.6) (2026-05-08)


### Bug Fixes

* **lint:** scope animationDuration to its only use site ([345a91c](https://github.com/klbsjpolp/skip-bo/commit/345a91c8b6c00ee3bad520f8164431eab4c20f84))



## [1.31.5](https://github.com/klbsjpolp/skip-bo/compare/v1.31.4...v1.31.5) (2026-05-08)



## [1.31.4](https://github.com/klbsjpolp/skip-bo/compare/v1.31.3...v1.31.4) (2026-05-08)



## [1.31.3](https://github.com/klbsjpolp/skip-bo/compare/v1.31.2...v1.31.3) (2026-05-08)



## [1.31.2](https://github.com/klbsjpolp/skip-bo/compare/v1.31.1...v1.31.2) (2026-05-08)



## [1.31.1](https://github.com/klbsjpolp/skip-bo/compare/v1.31.0...v1.31.1) (2026-05-08)



# [1.31.0](https://github.com/klbsjpolp/skip-bo/compare/v1.30.6...v1.31.0) (2026-05-06)


### Features

* **origami:** add group-specific clip-paths for confetti bursts ([77caa71](https://github.com/klbsjpolp/skip-bo/commit/77caa71a8f72f3d1351b13abf4dc503c60146b64))



## [1.30.6](https://github.com/klbsjpolp/skip-bo/compare/v1.30.5...v1.30.6) (2026-05-06)


### Bug Fixes

* **pwa:** switch SW registration from autoUpdate to prompt ([7e348a3](https://github.com/klbsjpolp/skip-bo/commit/7e348a3664bd4f259a1d69df8a8d5ca8e7286e23))



## [1.30.5](https://github.com/klbsjpolp/skip-bo/compare/v1.30.4...v1.30.5) (2026-05-05)



## [1.30.4](https://github.com/klbsjpolp/skip-bo/compare/v1.30.3...v1.30.4) (2026-05-05)


### Bug Fixes

* **deps:** upgrade eslint 10, typescript 6, typescript-eslint 8.59 ([b0e35d6](https://github.com/klbsjpolp/skip-bo/commit/b0e35d64c1ce7f6f088bee76e9b14585593af0c4))



## [1.30.3](https://github.com/klbsjpolp/skip-bo/compare/v1.30.2...v1.30.3) (2026-05-05)


### Bug Fixes

* **lint:** avoid unused-directive error on [@typescript-eslint](https://github.com/typescript-eslint) 8.57 ([f8ac2f0](https://github.com/klbsjpolp/skip-bo/commit/f8ac2f0714ab5279736684a7b64a07807cd01ff1))
* **lint:** remove type assertions flagged by [@typescript-eslint](https://github.com/typescript-eslint) 8.59 ([418d0b1](https://github.com/klbsjpolp/skip-bo/commit/418d0b1aa6715d5bafc711ffaafa8e9e3345e2d8))



## [1.30.2](https://github.com/klbsjpolp/skip-bo/compare/v1.30.1...v1.30.2) (2026-05-05)



## [1.30.1](https://github.com/klbsjpolp/skip-bo/compare/v1.30.0...v1.30.1) (2026-05-05)



# [1.30.0](https://github.com/klbsjpolp/skip-bo/compare/v1.29.7...v1.30.0) (2026-05-05)


### Bug Fixes

* **theme/paper:** make paper sheet layers scroll as one ([dbfb4e7](https://github.com/klbsjpolp/skip-bo/commit/dbfb4e7355001e493caace1808255f5ecd74b000))
* **web:** animate refilled slot when opponent empties hand online ([29ad4fc](https://github.com/klbsjpolp/skip-bo/commit/29ad4fc3575e15952a535843c39e985ae01e7aed))
* **web:** mask retreat pile during opponent build-pile completion ([dbd4973](https://github.com/klbsjpolp/skip-bo/commit/dbd4973b16f2585431c1d7cdbed849baecc180ff))


### Features

* **themes/origami:** smooth tint via color-mix on data-value ([2cb61e6](https://github.com/klbsjpolp/skip-bo/commit/2cb61e645202e472087583252525ce55ac4cc08c))
* **themes:** replace pastel with origami theme ([4a6c738](https://github.com/klbsjpolp/skip-bo/commit/4a6c73806011e7dae95ddf30b67f386908b57c65))



## [1.29.7](https://github.com/klbsjpolp/skip-bo/compare/v1.29.6...v1.29.7) (2026-05-03)



## [1.29.6](https://github.com/klbsjpolp/skip-bo/compare/v1.29.5...v1.29.6) (2026-05-03)



## [1.29.5](https://github.com/klbsjpolp/skip-bo/compare/v1.29.4...v1.29.5) (2026-05-02)


### Bug Fixes

* **themes:** adjust card number alignment in paper theme ([22f685b](https://github.com/klbsjpolp/skip-bo/commit/22f685b39a7cdcbbfb96fce9bee254371fb0f88a))



## [1.29.4](https://github.com/klbsjpolp/skip-bo/compare/v1.29.3...v1.29.4) (2026-05-02)



## [1.29.3](https://github.com/klbsjpolp/skip-bo/compare/v1.29.2...v1.29.3) (2026-05-02)



## [1.29.2](https://github.com/klbsjpolp/skip-bo/compare/v1.29.1...v1.29.2) (2026-05-02)



## [1.29.1](https://github.com/klbsjpolp/skip-bo/compare/v1.29.0...v1.29.1) (2026-05-02)



# [1.29.0](https://github.com/klbsjpolp/skip-bo/compare/v1.28.2...v1.29.0) (2026-05-02)


### Features

* **themes:** replace "light" theme with redesigned "paper" theme ([beb3ac0](https://github.com/klbsjpolp/skip-bo/commit/beb3ac072d2047a170e4655e5ff211b0f33f035e))



## [1.28.2](https://github.com/klbsjpolp/skip-bo/compare/v1.28.1...v1.28.2) (2026-05-02)



## [1.28.1](https://github.com/klbsjpolp/skip-bo/compare/v1.28.0...v1.28.1) (2026-05-02)



# [1.28.0](https://github.com/klbsjpolp/skip-bo/compare/v1.27.1...v1.28.0) (2026-05-02)


### Features

* **settings:** add commit command skills to allowed Bash actions ([84fa417](https://github.com/klbsjpolp/skip-bo/commit/84fa41710e3068ae72ac6ee295fc62c2cdc7376a))
* **themes:** refine midnight card back ([1a2a74d](https://github.com/klbsjpolp/skip-bo/commit/1a2a74d8e3e7bbaf7f26b395ebe37df1c2e63e33))
* **themes:** triple star density in midnight body background ([a7c7e50](https://github.com/klbsjpolp/skip-bo/commit/a7c7e5067837b6fa11ce9a2ed835e189b91ecf9c))



## [1.27.1](https://github.com/klbsjpolp/skip-bo/compare/v1.27.0...v1.27.1) (2026-05-01)



# [1.27.0](https://github.com/klbsjpolp/skip-bo/compare/v1.26.3...v1.27.0) (2026-05-01)


### Features

* **animations:** decouple card actions from animations ([102851a](https://github.com/klbsjpolp/skip-bo/commit/102851ae2ffe4d3622034ffc0ed358027a6566b9))



## [1.26.3](https://github.com/klbsjpolp/skip-bo/compare/v1.26.2...v1.26.3) (2026-05-01)



## [1.26.2](https://github.com/klbsjpolp/skip-bo/compare/v1.26.1...v1.26.2) (2026-05-01)


### Bug Fixes

* **web:** stop card layout shifts on theme/dropdown changes ([7453350](https://github.com/klbsjpolp/skip-bo/commit/74533503256cf3af80967ebe601c604b8e72911a))



## [1.26.1](https://github.com/klbsjpolp/skip-bo/compare/v1.26.0...v1.26.1) (2026-05-01)


### Bug Fixes

* **web:** replace green with indigo on Skip-Bo cards and card backs ([0093a83](https://github.com/klbsjpolp/skip-bo/commit/0093a839654a9897cee2975f5c779d9c77a361ee)), closes [#4f46e5](https://github.com/klbsjpolp/skip-bo/issues/4f46e5)



# [1.26.0](https://github.com/klbsjpolp/skip-bo/compare/v1.25.0...v1.26.0) (2026-04-29)


### Bug Fixes

* **web:** keep body background-color solid on themed pages ([29735b1](https://github.com/klbsjpolp/skip-bo/commit/29735b185a74811ecec7992f512235e0c342e39e))


### Features

* **ci:** allow `ipconfig` command in Claude Code settings ([6250d78](https://github.com/klbsjpolp/skip-bo/commit/6250d7814492695d647a1c3bf00f84793e6d5061))



# [1.25.0](https://github.com/klbsjpolp/skip-bo/compare/v1.24.0...v1.25.0) (2026-04-29)


### Features

* **protocol:** include stock pile size in current turn indicator ([ca8466d](https://github.com/klbsjpolp/skip-bo/commit/ca8466d4cdf6863539280f615308defb05d86079))



# [1.24.0](https://github.com/klbsjpolp/skip-bo/compare/v1.23.0...v1.24.0) (2026-04-29)


### Features

* **web:** add dynamic gear icon and colors to victory burst styling ([3c2d5d3](https://github.com/klbsjpolp/skip-bo/commit/3c2d5d365fadc75ca1c73509228ff07b19161754))



# [1.23.0](https://github.com/klbsjpolp/skip-bo/compare/v1.22.1...v1.23.0) (2026-04-28)


### Features

* **ci:** add npm test and dev:api run configurations for IDE ([99928b6](https://github.com/klbsjpolp/skip-bo/commit/99928b6e97aa3a0d1757a5e0743ece290e2e1ec9))
* **ci:** allow `ps` command in Claude Code settings ([c117ee9](https://github.com/klbsjpolp/skip-bo/commit/c117ee91b28bfe3cc62ebf0437725ea557d94c3d))
* **web:** enhance steampunk theme with new textures and card effects ([c22a661](https://github.com/klbsjpolp/skip-bo/commit/c22a66133fc0f4226c97de8032ec2c4adc2048c7))



## [1.22.1](https://github.com/klbsjpolp/skip-bo/compare/v1.22.0...v1.22.1) (2026-04-28)


### Bug Fixes

* **web:** break iOS PWA splash → blank reload loop on hard updates ([57335f3](https://github.com/klbsjpolp/skip-bo/commit/57335f3a12d3c20f442d4f1d8dc04260b95b37bb))



# [1.22.0](https://github.com/klbsjpolp/skip-bo/compare/v1.21.1...v1.22.0) (2026-04-28)


### Features

* **web:** sync iOS PWA status bar color with active theme ([8d8dde9](https://github.com/klbsjpolp/skip-bo/commit/8d8dde94be39356d08cedde349af321b0661127e))



## [1.21.1](https://github.com/klbsjpolp/skip-bo/compare/v1.21.0...v1.21.1) (2026-04-28)


### Bug Fixes

* **multiplayer:** no disconnect timers or rejoin for finished games ([ee9dab8](https://github.com/klbsjpolp/skip-bo/commit/ee9dab8f2045787024254fc0516da438cff463a3))



# [1.21.0](https://github.com/klbsjpolp/skip-bo/compare/v1.20.2...v1.21.0) (2026-04-28)


### Features

* **protocol:** restrict room code to letters only ([b21def8](https://github.com/klbsjpolp/skip-bo/commit/b21def89c5b5675ad71cebf3be2e503bf4a8c948))
* **protocol:** shorten room code to 3 characters ([7626911](https://github.com/klbsjpolp/skip-bo/commit/7626911235fcad9b2999000cf07bd10a872d79ac))



## [1.20.2](https://github.com/klbsjpolp/skip-bo/compare/v1.20.1...v1.20.2) (2026-04-28)



## [1.20.1](https://github.com/klbsjpolp/skip-bo/compare/v1.20.0...v1.20.1) (2026-04-28)


### Bug Fixes

* **web:** keep top remote seat above siblings in 3+ player board ([43da645](https://github.com/klbsjpolp/skip-bo/commit/43da6458cbdc7b6d72587a5247aa8731707f49b1))
* **web:** trigger retreat animation before optimistic commit ([765b050](https://github.com/klbsjpolp/skip-bo/commit/765b050c4ec375037b78e78731c7788378ba9862))



# [1.20.0](https://github.com/klbsjpolp/skip-bo/compare/v1.19.1...v1.20.0) (2026-04-28)


### Bug Fixes

* **tests:** improve roomService test robustness and add seat validation ([171c37b](https://github.com/klbsjpolp/skip-bo/commit/171c37baf1354b4a7a369980b7b5548bf96de66a))
* **tests:** make realtime-api tests deterministic under shuffled seats ([7b5eb42](https://github.com/klbsjpolp/skip-bo/commit/7b5eb42dbe3c694218bf8c8ee6c8ef28a06fe55d))
* **tsconfig:** revert moduleResolution to bundler ([7be08cb](https://github.com/klbsjpolp/skip-bo/commit/7be08cb0aa50f5c607177ccf34c434a173f052b4))
* **web:** ensure correct view state before AI animation triggers ([13ad655](https://github.com/klbsjpolp/skip-bo/commit/13ad655f9a60fbfffdf36c15919a8da18c2087e1))
* **web:** polyfill localStorage in vitest setup for Node 22+ ([5e22b85](https://github.com/klbsjpolp/skip-bo/commit/5e22b85e88cbe752dd6c399cec4f856e389ac0f3))


### Features

* **theme:** add shooting stars background to retro-space theme ([3657102](https://github.com/klbsjpolp/skip-bo/commit/36571022813fff7209ed977dc35fa949307f3c81))



## [1.19.1](https://github.com/klbsjpolp/skip-bo/compare/v1.19.0...v1.19.1) (2026-04-27)


### Bug Fixes

* **theme:** update writing-mode in vertical-text utility for correctness ([3981ec3](https://github.com/klbsjpolp/skip-bo/commit/3981ec36171c9f0a736161c3ba655b0b39269f25))



# [1.19.0](https://github.com/klbsjpolp/skip-bo/compare/v1.18.0...v1.19.0) (2026-04-27)


### Bug Fixes

* **web:** conditionally render copy button in LobbyDialog during dev ([17be735](https://github.com/klbsjpolp/skip-bo/commit/17be735f28db1d3b5251a0a23b388db5eab537cc))
* **web:** drop manual memoization for playersBySeatIndex ([3c42721](https://github.com/klbsjpolp/skip-bo/commit/3c427214b0127c76b0b0d89250f4ce5d96926c8c))
* **web:** enhance OnlineStatusStrip with disconnected seat status ([9075bda](https://github.com/klbsjpolp/skip-bo/commit/9075bda095d5fa194d4a75bcc2f8e96608800123))


### Features

* **multiplayer:** 5-minute reconnection grace for dropped players ([16b867f](https://github.com/klbsjpolp/skip-bo/commit/16b867f92e0090fcd85b4ca81f9c0cab54755447))



# [1.18.0](https://github.com/klbsjpolp/skip-bo/compare/v1.17.1...v1.18.0) (2026-04-26)


### Features

* **theme/candy:** refine styles with hover and selection effects ([29114fa](https://github.com/klbsjpolp/skip-bo/commit/29114fa4845c02b03587d24d8c45710bc2cdc080))
* **theme/pastel:** improve typography, burst shapes, and imports ([7a8335d](https://github.com/klbsjpolp/skip-bo/commit/7a8335de65bed3d44805a3f3871d2032431319ab))
* **theme/rainbow:** add sky-time drift and align range colors ([f73f689](https://github.com/klbsjpolp/skip-bo/commit/f73f6894bf600cbf5920acaf93d71ec1eb2d922a))
* **theme/steampunk:** adjust card corner number spacing for lg screens ([e183f45](https://github.com/klbsjpolp/skip-bo/commit/e183f456da074a2845bc67e6dd597db3adddf2f0))
* **theme:** refine typography, imports, and add `steampunk` updates ([dd578b7](https://github.com/klbsjpolp/skip-bo/commit/dd578b78f1ee6f677db494c851da7826d8f56531))
* **theme:** replace all h3 with h2 for improved semantic consistency ([fabcf8c](https://github.com/klbsjpolp/skip-bo/commit/fabcf8c3d1d1cc0a8a6c319280f7eb39a69b55bb))



## [1.17.1](https://github.com/klbsjpolp/skip-bo/compare/v1.17.0...v1.17.1) (2026-04-25)



# [1.17.0](https://github.com/klbsjpolp/skip-bo/compare/v1.16.2...v1.17.0) (2026-04-25)


### Features

* **settings:** add preview_start command to Claude MCP settings ([d1deb06](https://github.com/klbsjpolp/skip-bo/commit/d1deb067dbf43d3fc7e210fe081f20ad33a7f0bb))
* **theme/minecraft:** add firework burst and ambient pixel drift ([81df208](https://github.com/klbsjpolp/skip-bo/commit/81df208acccea645253d4ccc8df460491c2989a2))
* **theme/neon:** add synthwave grid floor, card trail, VHS aberration ([98675f7](https://github.com/klbsjpolp/skip-bo/commit/98675f74db240c8a0fc368137506fbb4a077fa94))
* **theme/retro-space:** add inbound victory flyby streak ([6ffcc2d](https://github.com/klbsjpolp/skip-bo/commit/6ffcc2d5ca78aeaa67e3097b49c874071fe6d4ed))
* **theme/retro:** add CRT scanlines, fonts, slot contrast, confetti ([dd43754](https://github.com/klbsjpolp/skip-bo/commit/dd43754c7a13d85d95a0a603e7c6f729adc54818))



## [1.16.2](https://github.com/klbsjpolp/skip-bo/compare/v1.16.1...v1.16.2) (2026-04-24)



## [1.16.1](https://github.com/klbsjpolp/skip-bo/compare/v1.16.0...v1.16.1) (2026-04-24)


### Bug Fixes

* **web:** draw animation lands exactly in hand slot ([7d9c07f](https://github.com/klbsjpolp/skip-bo/commit/7d9c07f3d68ede440a6e80c9bc6f95a06bd1c175))



# [1.16.0](https://github.com/klbsjpolp/skip-bo/compare/v1.15.2...v1.16.0) (2026-04-24)


### Features

* add specialized agents, hooks, and skills for review automation ([a622a1a](https://github.com/klbsjpolp/skip-bo/commit/a622a1ab3e9874a79d940150da0e85384fab2770))



## [1.15.2](https://github.com/klbsjpolp/skip-bo/compare/v1.15.1...v1.15.2) (2026-04-23)


### Bug Fixes

* **web:** refine player area styles in Minecraft theme ([fd9e17a](https://github.com/klbsjpolp/skip-bo/commit/fd9e17a2a4ca298c8ebec2ed4d10ebaf18978a2b))



## [1.15.1](https://github.com/klbsjpolp/skip-bo/compare/v1.15.0...v1.15.1) (2026-04-23)



# [1.15.0](https://github.com/klbsjpolp/skip-bo/compare/v1.14.0...v1.15.0) (2026-04-23)


### Bug Fixes

* **playwright:** update console and game state logs for debugging ([0ade738](https://github.com/klbsjpolp/skip-bo/commit/0ade738fc7f08c8dfdb7180f95f33c8f1e20188f))
* **realtime-api:** track disconnected connections in FakeBroadcaster ([046c719](https://github.com/klbsjpolp/skip-bo/commit/046c71951990bcd9cb3a3125ba9198edcda87989))
* **web:** adjust styles and remove obsolete files for consistency ([5704784](https://github.com/klbsjpolp/skip-bo/commit/570478456b3bf2d2668487795289e1ac51db9227))
* **web:** remove obsolete lobby removal reset in `useOnlineSkipBoGame` ([a023af4](https://github.com/klbsjpolp/skip-bo/commit/a023af4d896da77922264aa853600a3cae6c91ac))


### Features

* **multiplayer:** add lobby waiting room with ready/kick/leave flow ([7234123](https://github.com/klbsjpolp/skip-bo/commit/7234123e854b6b713fb52b4efba6129a69dd90cc))



# [1.14.0](https://github.com/klbsjpolp/skip-bo/compare/v1.13.1...v1.14.0) (2026-04-22)


### Bug Fixes

* **web:** add `normal-card` class for consistent card styling ([19d5a5c](https://github.com/klbsjpolp/skip-bo/commit/19d5a5c67a10cd9e14687c35d19634b166c25dec))


### Features

* **web:** add active turn styling for player area in Minecraft theme ([bbf7e19](https://github.com/klbsjpolp/skip-bo/commit/bbf7e199bfbb1e0e6eb0ac5a7e89e21b62a74528))



## [1.13.1](https://github.com/klbsjpolp/skip-bo/compare/v1.13.0...v1.13.1) (2026-04-21)


### Bug Fixes

* **ci:** opt into Node.js 24 for actions and fix paths-filter base ref ([0d056bd](https://github.com/klbsjpolp/skip-bo/commit/0d056bd73b3167a151ddd369c0ced32f5bd3cf21))



# [1.13.0](https://github.com/klbsjpolp/skip-bo/compare/v1.12.1...v1.13.0) (2026-04-21)


### Features

* **web:** add target pile length tracking for animation masking ([e6ba2eb](https://github.com/klbsjpolp/skip-bo/commit/e6ba2eb3595f47cbc9cf59973aea72d353a6de52))



## [1.12.1](https://github.com/klbsjpolp/skip-bo/compare/v1.12.0...v1.12.1) (2026-04-21)


### Bug Fixes

* **web:** avoid online discard message flicker ([b7b0fa3](https://github.com/klbsjpolp/skip-bo/commit/b7b0fa3b08d1ac1fb14be953fa723a691518cf10))



# [1.12.0](https://github.com/klbsjpolp/skip-bo/compare/v1.11.1...v1.12.0) (2026-04-18)


### Bug Fixes

* **web:** address all review comments on WAAPI animation PR ([f537de7](https://github.com/klbsjpolp/skip-bo/commit/f537de72fea6d64307406e11f160cf3c50765c9f))


### Features

* **settings:** update permissions for Git and Bash commands ([4c3b040](https://github.com/klbsjpolp/skip-bo/commit/4c3b0406cebfba70a83d9e802d367d99ccdbf0bb))
* **web:** replace CSS transitions with WAAPI, add Skip-Bo morph ([997c4ac](https://github.com/klbsjpolp/skip-bo/commit/997c4acd35f4f4c552500864f57c9515fae0f4b0))



## [1.11.1](https://github.com/klbsjpolp/skip-bo/compare/v1.11.0...v1.11.1) (2026-04-18)


### Bug Fixes

* **deps:** add `@vitest/ui` dependency and update `pnpm-lock.yaml` ([4f31930](https://github.com/klbsjpolp/skip-bo/commit/4f31930ddd97875fd20baff43a5f06ceeadc5c8f))
* **web:** update OnlineGameBoard styles and refine room status layout ([1476961](https://github.com/klbsjpolp/skip-bo/commit/14769618a7c780205b7a8e616ccc12ee6e8b0d7b))



# [1.11.0](https://github.com/klbsjpolp/skip-bo/compare/v1.10.0...v1.11.0) (2026-04-18)


### Features

* **protocol:** use player display names in game messages ([3b9bc03](https://github.com/klbsjpolp/skip-bo/commit/3b9bc03d36db45bec7637cc9ab6fd5e6dd663190))



# [1.10.0](https://github.com/klbsjpolp/skip-bo/compare/v1.9.1...v1.10.0) (2026-04-16)


### Bug Fixes

* **web:** consolidate normal-card utility and optimize styles ([f5337de](https://github.com/klbsjpolp/skip-bo/commit/f5337dec6c5ee5f88ed22d29572cfdde6421a88f))


### Features

* **debug:** add DEBUG_WIN action and support for test scenarios ([0ad2244](https://github.com/klbsjpolp/skip-bo/commit/0ad2244b95d15f5765a1d245baa9b0babab338e5))



## [1.9.1](https://github.com/klbsjpolp/skip-bo/compare/v1.9.0...v1.9.1) (2026-04-15)


### Bug Fixes

* **web:** refine build pile animation staggering logic ([13e5ddc](https://github.com/klbsjpolp/skip-bo/commit/13e5ddcf776c2130bb2961101e4544a7eb9b05b1))



# [1.9.0](https://github.com/klbsjpolp/skip-bo/compare/v1.8.3...v1.9.0) (2026-04-13)


### Bug Fixes

* **web:** avoid useEffectEvent lint violation ([15390d6](https://github.com/klbsjpolp/skip-bo/commit/15390d6d2c514733dc71fb18fe8a21d2df96cfab))


### Features

* **web:** add PWA update gating and runtime version checks ([e78662d](https://github.com/klbsjpolp/skip-bo/commit/e78662d4ecfe086f65262acde65d49c9ae720eca))



## [1.8.3](https://github.com/klbsjpolp/skip-bo/compare/v1.8.2...v1.8.3) (2026-04-13)



## [1.8.2](https://github.com/klbsjpolp/skip-bo/compare/v1.8.1...v1.8.2) (2026-04-13)


### Bug Fixes

* **ci:** fetch full history for release versioning ([174bbc4](https://github.com/klbsjpolp/skip-bo/commit/174bbc4277e8a7f4d731462d3f5a165c0a00f620))



## 1.8.1 (2026-04-12)



# 1.8.0 (2026-04-12)


### Features

* **ai:** improve AI opponent awareness and threat evaluation ([b447fee](https://github.com/klbsjpolp/skip-bo/commit/b447fee81074108a3b6cbb1545fa25c0ae065ba2))



# 1.7.0 (2026-04-12)


### Features

* **monitoring:** refine Sentry trace propagation and configuration ([1d2a22c](https://github.com/klbsjpolp/skip-bo/commit/1d2a22cc272d488e5716e8ae23161857b69419e7))



## 1.6.1 (2026-04-11)


### Bug Fixes

* **web:** sequence retreat pile completion animation ([4d28dba](https://github.com/klbsjpolp/skip-bo/commit/4d28dba39ab9638ba6630836083eb47a04e99e25))



# 1.6.0 (2026-04-11)


### Features

* **web:** add interaction lock for animations and online actions ([6e3c2fe](https://github.com/klbsjpolp/skip-bo/commit/6e3c2feb0b640c7cb5206232df334d3c5803f51f))



## 1.5.1 (2026-04-11)



# 1.5.0 (2026-04-11)


### Features

* **web:** add interaction lock for online gameplay actions ([d926876](https://github.com/klbsjpolp/skip-bo/commit/d926876e31ff0526368ab91af0a446d45a9695d6))



## 1.4.2 (2026-04-10)


### Bug Fixes

* **api:** fix linting issues ([69d3bbb](https://github.com/klbsjpolp/skip-bo/commit/69d3bbb54feaac6b53a9ef3614927bbee169d19c))



## 1.4.1 (2026-04-10)



# 1.4.0 (2026-04-06)


### Features

* **build:** update Node.js runtime to 22.x ([056d7a5](https://github.com/klbsjpolp/skip-bo/commit/056d7a5dc65a57ca5b23c4aefe0cd21647a59c0f))



# 1.3.0 (2026-04-06)


### Features

* **monitoring:** add alarms for Lambda, DynamoDB, and API Gateway ([8265987](https://github.com/klbsjpolp/skip-bo/commit/8265987822caf5202d541680c6402253fb3bae87))



## 1.2.2 (2026-04-06)



## 1.2.1 (2026-04-06)



# 1.2.0 (2026-04-05)


### Features

* **ci:** add support for multiple AWS roles and update permissions ([ed6a115](https://github.com/klbsjpolp/skip-bo/commit/ed6a115458b6b11e1686a1fad490d2b498830ab1))



## 1.1.1 (2026-04-05)



# [1.1.0](https://github.com/klbsjpolp/skip-bo/compare/v1.0.12...v1.1.0) (2026-04-05)


### Features

* **web:** add runtime-based API configuration for online multiplayer ([67ae85b](https://github.com/klbsjpolp/skip-bo/commit/67ae85bb96c4beb9452e75ac05e01f1bd65490ac))



## [1.0.12](https://github.com/klbsjpolp/skip-bo/compare/v1.0.11...v1.0.12) (2026-04-05)



## [1.0.11](https://github.com/klbsjpolp/skip-bo/compare/v1.0.10...v1.0.11) (2026-04-05)


### Bug Fixes

* **web:** improve animation handling for settled card states ([beb961b](https://github.com/klbsjpolp/skip-bo/commit/beb961b81c77cbab6f98244d51193f8865afe108))



## [1.0.10](https://github.com/klbsjpolp/skip-bo/compare/v1.0.9...v1.0.10) (2026-04-05)



## [1.0.9](https://github.com/klbsjpolp/skip-bo/compare/v1.0.8...v1.0.9) (2026-04-05)


### Bug Fixes

* **web:** add new button variants and improve OnlineStatusStrip layout ([547252e](https://github.com/klbsjpolp/skip-bo/commit/547252e7a76f6303731d1931e71a2ce569db07ab))



## [1.0.8](https://github.com/klbsjpolp/skip-bo/compare/v1.0.7...v1.0.8) (2026-04-05)


### Bug Fixes

* **web:** improve dialog styles and theme secondary color consistency ([f43c215](https://github.com/klbsjpolp/skip-bo/commit/f43c215e8ef446929296f925fc8d408d984a2913))



## [1.0.7](https://github.com/klbsjpolp/skip-bo/compare/v1.0.6...v1.0.7) (2026-04-05)


### Bug Fixes

* **web:** update debugStrip layout and add growth spacer ([eca8d3d](https://github.com/klbsjpolp/skip-bo/commit/eca8d3d7cd78907dcda51641e4a774f8c5c818bc))



## [1.0.6](https://github.com/klbsjpolp/skip-bo/compare/v1.0.5...v1.0.6) (2026-04-05)


### Bug Fixes

* **web:** conditionally adjust debugStrip alignment in App layout ([8ab6662](https://github.com/klbsjpolp/skip-bo/commit/8ab6662ae78d790bd110b81e578a18f00373130c))
* **web:** update meta tag for mobile web app compatibility ([92d466e](https://github.com/klbsjpolp/skip-bo/commit/92d466ed72bc60586133550a5b7b49fdebdac94a))



## [1.0.5](https://github.com/klbsjpolp/skip-bo/compare/v1.0.4...v1.0.5) (2026-04-05)


### Bug Fixes

* **ci:** restore realtime guard and refresh snapshots ([44038db](https://github.com/klbsjpolp/skip-bo/commit/44038db222bc8a1511994f5cee39ee2a50521be6))



## [1.0.4](https://github.com/klbsjpolp/skip-bo/compare/v1.0.3...v1.0.4) (2026-04-05)


### Bug Fixes

* **web:** add engraved glass victory crown ([c4f6778](https://github.com/klbsjpolp/skip-bo/commit/c4f67783d7b0d60e6a9ce54b10f88e188f44f902))
* **web:** close new game dialog before local restart ([8afce6d](https://github.com/klbsjpolp/skip-bo/commit/8afce6dbaa40a57af162f0e969c1c59f91e0ee90))
* **web:** fill retro victory crowns ([c4e7b84](https://github.com/klbsjpolp/skip-bo/commit/c4e7b8474c060313075b0275cdbfbf231aac8014))
* **web:** fill retro victory crowns ([92ca2c7](https://github.com/klbsjpolp/skip-bo/commit/92ca2c7827399fcb071edf4250a7bd08adb3227f))
* **web:** fill retro victory crowns ([0d6c47d](https://github.com/klbsjpolp/skip-bo/commit/0d6c47de634e1ac59b1eff2cf9419e5ae51ef5aa))
* **web:** fill retro victory crowns ([00b3d54](https://github.com/klbsjpolp/skip-bo/commit/00b3d5474257a63fde5644dfab78ea6844a1d0d6))
* **web:** improve pastel victory visibility ([aaf24b4](https://github.com/klbsjpolp/skip-bo/commit/aaf24b4f64eeb39a79b79500f2e152c2bc24bbbf))
* **web:** keep build piles visible during play animation ([198946a](https://github.com/klbsjpolp/skip-bo/commit/198946a5ba630e8b9dd9ab31c4237844c479e729))
* **web:** keep local discard piles visible during discard animation ([377231f](https://github.com/klbsjpolp/skip-bo/commit/377231f3231fca53c0b92bff85296634788ff16d))
* **web:** move debug button to footer ([06efbc0](https://github.com/klbsjpolp/skip-bo/commit/06efbc02d4cc6b33df21a2e26a1d7a0bfe9b8bd7))
* **web:** rebuild local deck on each new game ([70e5743](https://github.com/klbsjpolp/skip-bo/commit/70e574311db78d82f58987f039900470277f2cb0))
* **web:** reduce rainbow victory sun size ([b8ed84e](https://github.com/klbsjpolp/skip-bo/commit/b8ed84eb34ac14b07bd6c4482d19d3800d8d3f8a))
* **web:** reduce top page spacing ([76639c9](https://github.com/klbsjpolp/skip-bo/commit/76639c9fee5a64caed3aeb84825471b0abef3172))
* **web:** reduce top page whitespace ([3446f24](https://github.com/klbsjpolp/skip-bo/commit/3446f24477dca5b0b9618d0ae97a6d9000dbc586))
* **web:** reduce victory firework scale ([4593bd6](https://github.com/klbsjpolp/skip-bo/commit/4593bd654d6ec26c9c138ba3eb7dee8284d8f9f8))
* **web:** reduce victory firework spread ([593c245](https://github.com/klbsjpolp/skip-bo/commit/593c24542a9a024c750c14105c8f4deba7aa827b))
* **web:** shrink rainbow victory sun ([87a7f1b](https://github.com/klbsjpolp/skip-bo/commit/87a7f1bdb2b992c34b54723fac4b84a1be277d79))
* **web:** shrink rainbow victory sun on small screens ([c0dd1f5](https://github.com/klbsjpolp/skip-bo/commit/c0dd1f5eef779940cd33f65ef27cb62c36cd1d0a))
* **web:** soften glass victory crown ([d47c30c](https://github.com/klbsjpolp/skip-bo/commit/d47c30c56a1a0f2b31ec271650e4d23afb5317c1))
* **web:** strengthen pastel victory contrast ([cfa8c08](https://github.com/klbsjpolp/skip-bo/commit/cfa8c0892646a9a4cfceaa4cf0cab960d36462f0))
* **web:** tighten top page spacing ([1069b91](https://github.com/klbsjpolp/skip-bo/commit/1069b91c21e33fcbdc7d28515bdbe211b87309bb))
* **web:** type lazy game machine context ([4ce4ab6](https://github.com/klbsjpolp/skip-bo/commit/4ce4ab66b6bd4fea8b5b3cecdc0edb5ba599109a))
* **web:** unify button variant styles and move debug controls to footer ([938a019](https://github.com/klbsjpolp/skip-bo/commit/938a019b0bb2136d3682e84902c97d7322c4cfc8))



## [1.0.3](https://github.com/klbsjpolp/skip-bo/compare/v1.0.2...v1.0.3) (2026-04-04)


### Bug Fixes

* skip offline opentofu plan in ci ([c6ccc8e](https://github.com/klbsjpolp/skip-bo/commit/c6ccc8ec4742c6d648cde865ca362ae869d7eecd))



## [1.0.2](https://github.com/klbsjpolp/skip-bo/compare/v1.0.1...v1.0.2) (2026-04-04)


### Bug Fixes

* validate opentofu offline in ci ([19e61e7](https://github.com/klbsjpolp/skip-bo/commit/19e61e73a74ce9c644f1f9620d800c0b81be1419))



## [1.0.1](https://github.com/klbsjpolp/skip-bo/compare/v1.0.0...v1.0.1) (2026-04-04)


### Bug Fixes

* align infra format and theme switcher snapshot ([dc152ca](https://github.com/klbsjpolp/skip-bo/commit/dc152cab43752d19e78b84aa215f9db51a9a3a8d))



# [1.0.0](https://github.com/klbsjpolp/skip-bo/compare/v0.1.1...v1.0.0) (2026-04-04)


### Features

* split skip-bo into a workspace monorepo ([6a53836](https://github.com/klbsjpolp/skip-bo/commit/6a53836a61bffbb70c16fe5faac18168dd0443ec))


### BREAKING CHANGES

* repo scripts, paths, deployment workflows, and package layout now use the apps/packages/infra workspace structure.



## [0.1.1](https://github.com/klbsjpolp/skip-bo/compare/v0.1.0...v0.1.1) (2026-04-03)


### Bug Fixes

* **ui:** adjust card color for better visual consistency ([b61df65](https://github.com/klbsjpolp/skip-bo/commit/b61df65ba95b05e26e9c7332c83c642562d0048e))



# 0.1.0 (2026-04-03)


### Bug Fixes

* reposition discard-pile corner numbers in retro-space on small screens ([3015dd1](https://github.com/klbsjpolp/skip-bo/commit/3015dd11408efd41c96f89d95223830813730ba9))
* restore retro card back ([07467b8](https://github.com/klbsjpolp/skip-bo/commit/07467b8794f37aa2befc639870d810085e8ac38b))
* show correct human selection prompts ([4ab9f50](https://github.com/klbsjpolp/skip-bo/commit/4ab9f50995e46bc3f4a8d8201c20134a8fe61c11))
* **ui:** improve minecraft version badge contrast ([f2b97f5](https://github.com/klbsjpolp/skip-bo/commit/f2b97f57ffbf6e1147ab83e4eb6f3766a1be0938))
* upgrade lucide-react from 0.446.0 to 0.525.0 ([a471257](https://github.com/klbsjpolp/skip-bo/commit/a4712570ecf48d39f2ed247aa05948ae6cceef93))
* upgrade next-themes from 0.3.0 to 0.4.6 ([70fe58b](https://github.com/klbsjpolp/skip-bo/commit/70fe58bcaa078752b2db75b572ce4eadc4ff656b))


### Features

* **animations:** Make AI animations blockingThis change ensures that the game waits for AI card animations to complete before proceeding.Previously, the AI could sometimes play multiple cards in rapid succession without waiting for the corresponding animations to finish. This could lead to a confusing user experience where the UI couldn't keep up with the game's state.This has been addressed by introducing a waitForAnimations function that pauses the game's state machine until all active animations are complete. The flushSync utility from react-dom is also now used to ensure that animation state updates are applied synchronously, preventing race conditions. ([af34db8](https://github.com/klbsjpolp/skip-bo/commit/af34db83c43ec992d972bcc32d70db9e0f804589))
* **ci:** automate releases on deploy ([7f2e39f](https://github.com/klbsjpolp/skip-bo/commit/7f2e39f3bbaa75b74543671cf8b42866a3c159bf))
* Improve win message and card display ([2eb0bc7](https://github.com/klbsjpolp/skip-bo/commit/2eb0bc7dc98ec2115800253a8e7561f022476298))
* **ui:** display app release version ([cbf461a](https://github.com/klbsjpolp/skip-bo/commit/cbf461a0979b53676a881fccdf9ee90b1b57cea5))
