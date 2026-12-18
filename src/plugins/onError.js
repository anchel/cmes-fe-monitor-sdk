/**
 * cmes-monitor-sdk — editable derivative of @tencent/aegis-web-sdk 1.43.60.
 * Copyright (c) 2026 TencentCloud Real User Monitoring. MIT; see LICENSE and NOTICE.
 * Derived from the supplied bundle; original TypeScript/local symbol names were not available.
 */
export default function createOnErrorOptions(shared) {
  function stripUrlQueryHash(url) {
    if ("string" != typeof url || !url) return "";
    return url.split("#")[0].split("?")[0];
  }

  function extractStackUrls(traceText, fallbackUrl) {
    var urls = [];
    var seen = Object.create(null);
    function pushUrl(raw) {
      var cleaned = stripUrlQueryHash(raw);
      if (!cleaned || seen[cleaned]) return;
      seen[cleaned] = 1;
      urls.push(cleaned);
    }
    if ("string" == typeof fallbackUrl && fallbackUrl) {
      pushUrl(fallbackUrl);
    }
    if ("string" == typeof traceText && traceText) {
      var re = /https?:\/\/[^\s)'"]+/g;
      var match;
      while ((match = re.exec(traceText))) {
        var token = match[0].replace(/:\d+(?::\d+)?$/, "");
        pushUrl(token);
      }
    }
    return urls;
  }

  /**
   * 采集标准 window._debugIds（TC39 / Sentry / Vite / Webpack Debug ID 插件注入）
   * 未注入插件时返回空串，零开销、静默兼容。
   */
  function collectDebugIds(traceText, fallbackUrl) {
    try {
      var map = "undefined" != typeof window && window._debugIds;
      if (!map || "object" != typeof map) return "";
      var keys = Object.keys(map);
      if (!keys.length) return "";
      var urls = extractStackUrls(traceText, fallbackUrl);
      if (!urls.length) return "";
      var matched = Object.create(null);
      var matchedCount = 0;
      for (var i = 0; i < urls.length; i++) {
        var url = urls[i];
        var fileName = url.slice(url.lastIndexOf("/") + 1);
        for (var j = 0; j < keys.length; j++) {
          var stackKey = keys[j];
          var id = map[stackKey];
          if ("string" != typeof id || !id) continue;
          if (
            -1 !== stackKey.indexOf(url) ||
            (fileName && -1 !== stackKey.indexOf("/" + fileName))
          ) {
            matched[url] = id;
            matchedCount++;
            break;
          }
        }
      }
      if (!matchedCount) return "";
      var json = JSON.stringify(matched);
      return json.length <= 2048 ? json : "";
    } catch (_) {
      return "";
    }
  }

  return {
    name: "onError",
    onNewAegis: function (e) {
      this.startListen(e);
    },
    getFromParam: function (e) {
      return e.getCurrentPageUrl();
    },
    startListen: function (a) {
      function e(e) {
        var t;
        var n = e && (0, shared.stringifyLog)(e.reason);
        var stack =
          e && e.reason && "string" == typeof e.reason.stack
            ? e.reason.stack
            : "";
        var debugIds = collectDebugIds(stack, "");
        if (n) {
          var rejPayload = {
            msg: "PROMISE_ERROR: " + n,
            errorMsg:
              null ==
              (t =
                null ==
                (e =
                  (null == (t = e.reason) ? void 0 : t.message) ||
                  (null == (t = e.reason) ? void 0 : t.errMsg) ||
                  n)
                  ? void 0
                  : e.slice)
                ? void 0
                : t.call(e, 0, 150),
            level: shared.LogLevel.PROMISE_ERROR,
            from: s.getFromParam(a),
            originFrom: a.getOriginFrom(),
          };
          if (stack) rejPayload.trace = stack;
          if (debugIds) rejPayload.debugIds = debugIds;
          s.publishErrorLog(rejPayload, a);
        }
      }
      function t(e) {
        var t;
        if (
          (e =
            (null == e ? void 0 : e.target) ||
            (null == e ? void 0 : e.srcElement))
        ) {
          var n = e.src || e.href || "";
          var r = e.tagName;
          var r = (void 0 === r ? "script" : r).toLowerCase();
          var i = ["audio", "video"].includes(r);
          if (!i || (null != e && e.error)) {
            if (!(
              (0, shared.isIgnoredUrl)((t = n), a.config.hostUrl) ||
              -1 < window.location.href.indexOf(t)
            )) {
              var o = {
                msg:
                  r +
                  " load fail: " +
                  n +
                  " " +
                  (i
                    ? "\n\nerror code: " +
                      (null == (t = null == e ? void 0 : e.error)
                        ? void 0
                        : t.code) +
                      ("" !==
                      (null == (i = null == e ? void 0 : e.error)
                        ? void 0
                        : i.message)
                        ? "\nerror msg: " +
                          (null == (t = null == e ? void 0 : e.error)
                            ? void 0
                            : t.message)
                        : "")
                    : ""),
                level: shared.LogLevel.INFO,
                from: s.getFromParam(a),
                originFrom: a.getOriginFrom(),
              };
              if (/\.js$/.test(n)) o.level = shared.LogLevel.SCRIPT_ERROR;
              else if (/\.css$/.test(n)) o.level = shared.LogLevel.CSS_ERROR;
              else
                switch (r) {
                  case "script":
                    o.level = shared.LogLevel.SCRIPT_ERROR;
                    break;
                  case "link":
                    o.level = shared.LogLevel.CSS_ERROR;
                    break;
                  case "img":
                    o.level = shared.LogLevel.IMAGE_ERROR;
                    break;
                  case "audio":
                  case "video":
                    o.level = shared.LogLevel.MEDIA_ERROR;
                    break;
                  default:
                    return;
                }
              s.publishErrorLog(o, a);
            }
          } else
            console.log("may be media load success because error is undefine");
        }
      }
      var n;
      var r;
      var i;
      var o;
      var s = this;
      var l = window.onerror;
      window.onerror = function () {
        for (var e = [], t = 0; t < arguments.length; t++) e[t] = arguments[t];
        var n;
        var r = (0, shared.stringifyLog)(e[0]);
        if (
          !(
            "string" != typeof (n = r) ||
            !n ||
            shared.ignoredErrorMessages.some(function (e) {
              return -1 < n.indexOf(e);
            }) ||
            shared.ignoredReportUrls.some(function (e) {
              return -1 < n.indexOf(e);
            })
          )
        ) {
          var fileUrl = (0, shared.stringifyLog)(e[1]) || "";
          var lineNo = e[2] || 0;
          var colNo = e[3] || 0;
          var errObj = e[4];
          var stack =
            errObj && "string" == typeof errObj.stack && errObj.stack
              ? errObj.stack
              : fileUrl
                ? "at " + fileUrl + ":" + lineNo + ":" + colNo
                : "";
          var summaryMsg =
            errObj && "string" == typeof errObj.message && errObj.message
              ? errObj.message
              : r || "";
          var debugIds = collectDebugIds(stack, fileUrl);
          var errPayload = {
            msg:
              (r || "") +
              " @ (" +
              fileUrl +
              ":" +
              lineNo +
              ":" +
              colNo +
              ")\n          \n" +
              (0, shared.stringifyLog)(errObj || ""),
            level: shared.LogLevel.ERROR,
            from: s.getFromParam(a),
            originFrom: a.getOriginFrom(),
          };
          if (summaryMsg) errPayload.errorMsg = summaryMsg.slice(0, 150);
          if (stack) errPayload.trace = stack;
          if (debugIds) errPayload.debugIds = debugIds;
          s.publishErrorLog(errPayload, a);
        }
        null != l && l.call.apply(l, (0, shared.concatArrays)([window], e));
      };
      window.addEventListener("unhandledrejection", e);
      window.document.addEventListener("error", t, !0);
      a.lifeCycle.on("destroy", function () {
        0 === shared.errorPluginAlias.countInstance() &&
          (window.document.removeEventListener("unhandledrejection", e),
          window.document.removeEventListener("error", t, !0));
      });
      a.config.websocketHack &&
        ((n = {
          key: a.config.id + "-" + this.name,
          onErr: function (e) {
            var t;
            null != (t = s.publishWsErrorLog) && t.call(s, e, a);
          },
          sendErr: function (e) {
            var t;
            null != (t = s.publishWsErrorLog) && t.call(s, e, a);
          },
        }),
        (this.hackWebsocketConfig = n),
        (n = this.hackWebsocketConfig),
        window.Proxy) &&
        window.WebSocket &&
        ((r = window.WebSocket),
        window &&
          !r.isHack &&
          ((i = new Proxy(WebSocket, shared.websocketProxyHandler)),
          (r.isHack = !0),
          (window.WebSocket = i)),
        (o = n),
        shared.websocketListeners.find(function (e) {
          return e.key === o.key;
        }) ||
          (o && shared.websocketListeners.push(o)));
    },
    publishErrorLog: function (t, n) {
      this.$walk(function (e) {
        e === n && e.normalLogPipeline(t);
      });
    },
    publishWsErrorLog: function (e, t) {
      var n = e.connectUrl;
      this.publishErrorLog(
        {
          msg:
            "WEBSOCKET_ERROR: \n              connect: " +
            n +
            "\n              readyState: " +
            e.readyState +
            "\n              msg: " +
            e.msg,
          level: shared.LogLevel.WEBSOCKET_ERROR,
          from: this.getFromParam(t),
          originFrom: t.getOriginFrom(),
        },
        t,
      );
    },
    destroy: function () {
      var t;
      var e;
      this.option.publishErrorLog = function () {};
      this.option.hackWebsocketConfig &&
        ((t = this.option.hackWebsocketConfig),
        (window.WebSocket = shared.OriginalWebSocket),
        -1 !==
          (e = shared.websocketListeners.findIndex(function (e) {
            return e.key === t.key;
          }))) &&
        shared.websocketListeners.splice(e, 1);
    },
  };
}
