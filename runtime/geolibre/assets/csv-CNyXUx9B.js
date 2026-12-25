function n(t){const e=String(t);return/[",\r\n]/.test(e)?`"${e.replace(/"/g,'""')}"`:e}function r(t){return/^[=+\-@\t\r]/.test(t)?`'${t}`:t}export{r as n,n as t};
