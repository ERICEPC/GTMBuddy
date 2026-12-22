'use strict'

let materialsFrame

function openMaterialsCatalog(){
  // The embedded page has an opaque origin. This command contains no user data.
  materialsFrame?.contentWindow?.postMessage('gtm:open-materials-catalog','*')
}

function showMaterialsPanel(main,content,active){
  content.hidden=active
  if(active&&!materialsFrame){
    materialsFrame=document.createElement('iframe')
    materialsFrame.className='os-materials-frame'
    materialsFrame.title='N+X 官网材料管理'
    materialsFrame.setAttribute('sandbox','allow-scripts allow-downloads allow-popups allow-popups-to-escape-sandbox')
    materialsFrame.referrerPolicy='no-referrer'
    materialsFrame.src='materials.html?embed=gtm#/materials'
    main.append(materialsFrame)
  }
  // Keep this page mounted so existing drafts survive navigation within the dashboard.
  if(materialsFrame)materialsFrame.hidden=!active
  return active
}
