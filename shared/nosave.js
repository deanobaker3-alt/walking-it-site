/* (c) 2026 Dean Baker. All rights reserved. walkingit.com */
!function(){"use strict";try{if("1"!==localStorage.getItem("walkingit:nosave"))return;var t=Storage.prototype.setItem;Storage.prototype.setItem=function(e,o){if(this!==window.localStorage||"walkingit:nosave"===e)return t.call(this,e,o)}}catch(t){}}();
