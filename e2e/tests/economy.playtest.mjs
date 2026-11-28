import { test, expect } from "@playwright/test";

const variant = process.env.BTWRD_VARIANT ?? "main";
const expected = {main:[300,1000],zero:[0,1000],wallet:[0,300]}[variant];
if (!expected) throw Error("Unknown economy variant");
for (const stage of [1,2,3]) for (const mode of ["scripted-manual","auto"]) {
  test(`${variant} / stage ${stage} / ${mode}`, async ({page}, info) => {
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    // Fresh ordinary profile, only unlock stages for independent difficulty comparisons.
    // No battle stats, currency, hero levels, HP, RNG or game code is mocked.
    await page.addInitScript(() => localStorage.setItem("btw-unlocked-stage","3"));
    await page.goto("/?dev=0");
    await page.getByRole("button",{name:"출전",exact:true}).click();
    await page.locator(".stage-card").nth(stage-1).click();
    await expect(page.locator(".battle-lobby-launch")).toBeVisible();
    // Observe the DOM from the first rendered battle frame, before the first income tick.
    await page.evaluate(({mode,stage,variant}) => {
      const result = {variant,stage,mode,speed:5,initialGold:null,initialCapacity:null,firstDeploySeconds:null,castleHpAtFirstDeploy:null,firstUpgradeSeconds:null,maxWalletLevel:1,walletFullSeconds:0,elapsedSeconds:null,finalCastleHp:null,outcome:"timeout",deployCount:0};
      window.__economyPlaytest = result;
      let started=null, prev=null, lastDeploy=null, lastLevel=1;
      let nextSlot=1;
      const now=()=>performance.now();
      const gold=()=>document.querySelector(".stat-pill.gold b")?.textContent?.match(/[\d,]+/g)?.map(x=>Number(x.replaceAll(",","")));
      const hp=()=>{const v=parseFloat(document.querySelector(".our-castle .castle-hp span")?.style.width??"");return Number.isFinite(v)?Math.round(v*10):null;};
      const sample=()=>{
        if(!document.querySelector(".battle-shell")||result.elapsedSeconds!==null)return;
        const t=now(),g=gold();if(!g||g.length!==2)return;
        if(started===null){started=t;prev=t;result.initialGold=g[0];result.initialCapacity=g[1];}
        const elapsed=(t-started)/1000;
        if(g[0]>=g[1])result.walletFullSeconds+=(t-prev)/1000;
        prev=t;
        const level=Number(document.querySelector(".economy-info b")?.textContent?.match(/Lv\.(\d+)/)?.[1]??1);
        if(level>lastLevel&&result.firstUpgradeSeconds===null)result.firstUpgradeSeconds=elapsed;
        result.maxWalletLevel=Math.max(result.maxWalletLevel,level);lastLevel=level;
        const active=document.querySelectorAll(".battle-unit.hero:not(.dying)").length;
        if(active>0&&result.firstDeploySeconds===null){result.firstDeploySeconds=elapsed;result.castleHpAtFirstDeploy=hp();}
        const notice=document.querySelector(".wave-notice")?.textContent??"";
        if(notice.includes("출전!")&&notice!==lastDeploy)result.deployCount++;
        lastDeploy=notice;
        const end=document.querySelector(".result-box");
        if(end||elapsed>=150){result.outcome=end?.classList.contains("victory")?"victory":end?.classList.contains("defeat")?"defeat":"timeout";result.elapsedSeconds=elapsed;result.finalCastleHp=hp();return;}
        if(mode==="auto"){
          const auto=document.querySelector(".auto-com-control");
          if(auto?.textContent?.includes("OFF"))auto.click();
        } else {
          // Deterministic input policy: shield first, then cycle the 3 slots;
          // upgrade only while all units are on cooldown and the UI permits it.
          const cards=[...document.querySelectorAll(".hero-card-wrap")];
          for(let i=0;i<cards.length;i++){
            const slot=(nextSlot+i)%cards.length;
            if(cards[slot].classList.contains("ready")){
              cards[slot].querySelector("button")?.click();nextSlot=(slot+1)%cards.length;return;
            }
          }
          const upgrade=document.querySelector(".economy-upgrade");
          if(cards.length&&cards.every(c=>c.classList.contains("cooling"))&&upgrade&&!upgrade.disabled)upgrade.click();
        }
      };
      // Observe synchronously on DOM mutations to capture entry state before income.
      const observer=new MutationObserver(()=>{if(started===null)sample();});
      observer.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});
      setInterval(()=>{sample();if(result.elapsedSeconds!==null)observer.disconnect();},100);
    },{mode,stage,variant});
    await page.locator(".battle-lobby-launch").click();
    await expect(page.locator(".battle-shell")).toBeVisible();
    await page.waitForFunction(()=>window.__economyPlaytest?.elapsedSeconds!==null,{},{timeout:165_000});
    const report=await page.evaluate(()=>window.__economyPlaytest);
    report.walletFullSeconds=Number(report.walletFullSeconds.toFixed(2));
    console.log("ECONOMY_METRIC "+JSON.stringify(report));
    await info.attach("economy-metric",{body:JSON.stringify(report,null,2),contentType:"application/json"});
    expect(report.initialGold).toBe(expected[0]);
    expect(report.initialCapacity).toBe(expected[1]);
    expect(report.firstDeploySeconds).not.toBeNull();
    expect(report.outcome).not.toBe("timeout");
    expect(errors).toEqual([]);
    // Defeat is a real measured result, not a test infrastructure failure.
  });
}
