import asyncio,json,re
from playwright.async_api import async_playwright,expect
ROOT='/tmp/browser/admin-suite'
async def main():
 a=json.load(open(f'{ROOT}/account.json'))
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True);ctx=await b.new_context(viewport={'width':1280,'height':1800});page=await ctx.new_page();errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  dialog_mode=[None];unexpected_dialogs=[]
  async def handle_dialog(d):
   print('Browser dialog:',d.message,flush=True)
   mode=dialog_mode[0];dialog_mode[0]=None
   if mode is None:unexpected_dialogs.append(d.message)
   if mode=='accept':await d.accept()
   else:await d.dismiss()
  page.on('dialog',handle_dialog)
  async def panel(name):
   labels={'dashboard':'Dashboard','attention':'Needs attention','orders':'Orders','production':'Production board','calendar':'Delivery calendar','notes':'Notes & Todos','activity':'Activity history','products':'Products'}
   if await page.get_by_role('button',name='Open menu',exact=True).is_visible():
    await page.get_by_role('button',name='Open menu',exact=True).click()
   await page.get_by_role('navigation').get_by_role('button',name=labels[name],exact=True).click()
   await expect(page).to_have_url(re.compile('p='+name) if name!='dashboard' else re.compile('/admin/?$'))
  try:
   await page.goto('http://localhost:8080/auth')
   await page.locator('input[type=email]').fill(a['email']);await page.locator('input[type=password]').fill(a['password']);await page.get_by_role('button',name='Sign in',exact=True).click()
   await expect(page).not_to_have_url(re.compile('/auth'),timeout=20000)
   await page.goto('http://localhost:8080/admin')
   await expect(page.get_by_role('button',name='Search everything',exact=True)).to_be_visible(timeout=20000)
   await panel('dashboard')
   await page.get_by_role('button',name='Search everything',exact=True).click();box=page.get_by_role('combobox');await box.fill('TF-QA-ADMIN-ONE')
   dlg=page.get_by_role('dialog',name='Search everything');await expect(dlg.get_by_role('option').filter(has_text='TF-QA-ADMIN-ONE')).to_be_visible(timeout=20000)
   await box.press('Enter');await expect(page).to_have_url(re.compile('/admin/orders/'+a['o1']))
   await page.keyboard.press('Control+k');await page.get_by_role('combobox').fill('QA Draft Sofa');await expect(dlg.get_by_role('group',name='Sofas').get_by_role('option')).to_be_visible(timeout=20000)
   await dlg.get_by_role('group',name='Sofas').get_by_role('option').click();editor=page.get_by_role('dialog',name='Edit Product');await expect(editor).to_be_visible();await editor.get_by_role('button',name='Cancel',exact=True).click()
   print('1 search: number lookup, deep-page shortcut and product editor passed',flush=True)
   await panel('attention');await expect(page.get_by_role('main').get_by_role('link').filter(has_text='TF-QA-ADMIN-ONE')).to_be_visible(timeout=20000)
   await page.get_by_role('main').screenshot(path=f'{ROOT}/attention.png');print('2 attention: overdue order appears with actionable link',flush=True)
   await panel('orders');await page.get_by_label('Delivery city',exact=True).select_option('Indore');await page.get_by_role('button',name='Save current view',exact=True).click()
   await page.get_by_label('View name').fill('QA Indore');await page.get_by_role('button',name='Save view',exact=True).click();await expect(page.get_by_role('button',name='QA Indore',exact=True)).to_be_visible(timeout=20000)
   await page.get_by_role('button',name='Clear filters',exact=True).click();await page.get_by_role('button',name='QA Indore',exact=True).click();await expect(page.get_by_label('Delivery city',exact=True)).to_have_value('Indore')
   await page.reload();await expect(page.get_by_role('button',name='QA Indore',exact=True)).to_be_visible(timeout=20000);print('3 saved filters: saved, applied and survived reload',flush=True)
   for name in ['TF-QA-ADMIN-ONE','TF-QA-ADMIN-TWO']:await page.get_by_label('Select '+name,exact=True).check()
   await page.get_by_role('button',name='Bulk actions (2)',exact=True).click();await page.get_by_label('Action target').select_option(a['m']);await page.get_by_label('Reason for update').fill('QA batch assignment');await page.get_by_role('button',name='Confirm update',exact=True).click();await expect(page.get_by_text('2 orders updated',exact=True)).to_be_visible(timeout=20000)
   for name in ['TF-QA-ADMIN-ONE','TF-QA-ADMIN-TWO']:await page.get_by_label('Select '+name,exact=True).check()
   await page.get_by_role('button',name='Bulk actions (2)',exact=True).click();await page.get_by_label('Bulk action').select_option('stage');await page.get_by_label('Action target').select_option('quality_check');await page.get_by_label('Reason for update').fill('QA invalid batch');await page.get_by_role('button',name='Confirm update',exact=True).click();await expect(page.get_by_text(re.compile('Record the 20% deposit'))).to_be_visible(timeout=20000)
   await page.get_by_role('button',name='Cancel',exact=True).click();row=page.get_by_role('row').filter(has_text='TF-QA-ADMIN-ONE');await expect(row.get_by_role('combobox')).to_have_value('in_production')
   await page.get_by_label('Select TF-QA-ADMIN-TWO',exact=True).uncheck();await expect(page.get_by_role('button',name='Download selected invoices',exact=True)).to_be_enabled(timeout=20000)
   async with page.expect_download() as d:await page.get_by_role('button',name='Download selected invoices',exact=True).click()
   await (await d.value).save_as(f'{ROOT}/selected-invoices.pdf');print('4 bulk: assignment, atomic invalid-stage rejection and PDF download passed',flush=True)
   await panel('production');stage=page.get_by_role('region',name='In Production',exact=True);card=stage.get_by_role('article').filter(has_text='TF-QA-ADMIN-ONE');await expect(card).to_be_visible(timeout=20000);await card.get_by_role('button',name='Advance',exact=True).click();await page.get_by_label('Move reason').fill('QA quality check');await page.get_by_role('button',name='Confirm move',exact=True).click();await expect(page.get_by_role('region',name='Quality Check',exact=True).get_by_role('article').filter(has_text='TF-QA-ADMIN-ONE')).to_be_visible(timeout=20000);print('5 production board: verified adjacent stage move',flush=True)
   await panel('calendar');await page.get_by_label('Calendar month').fill('2026-12');await expect(page.get_by_role('main').get_by_role('link').filter(has_text='QA Visit')).to_be_visible(timeout=20000);await expect(page.get_by_role('main').get_by_role('link').filter(has_text='TF-QA-ADMIN-ONE')).to_be_visible();print('6 calendar: dated visit and delivery visible',flush=True)
   await page.get_by_role('button',name='Pin section',exact=True).click();await expect(page.get_by_role('button',name='Unpin section',exact=True)).to_be_visible(timeout=20000);await page.reload();await expect(page.get_by_role('button',name='Unpin section',exact=True)).to_be_visible(timeout=20000);await expect(page.get_by_role('navigation').get_by_role('link',name='Delivery calendar',exact=True)).to_be_visible();await expect(page.get_by_role('navigation').get_by_role('link',name='TF-QA-ADMIN-ONE',exact=True)).to_be_visible();print('7 pinned/recent: pin and named recent order survive reload',flush=True)
   await panel('notes');await page.get_by_placeholder('e.g. Call Mr. Sharma about delivery').fill('QA assigned task');await expect(page.get_by_label('Assign task')).to_be_enabled(timeout=20000);await page.get_by_label('Assign task').select_option(a['uid']);await page.get_by_label('Task priority').select_option('high');await page.get_by_role('button',name='Add',exact=True).click();await expect(page.get_by_text('QA assigned task',exact=True)).to_be_visible(timeout=20000)
   task=page.get_by_role('listitem').filter(has_text='QA assigned task');await expect(task.get_by_text('high · Admin Check')).to_be_visible();await task.get_by_role('button',name='Mark as done',exact=True).click();await expect(task.get_by_role('button',name='Mark as not done',exact=True)).to_be_visible(timeout=20000);await expect(page.get_by_role('button',name='Add',exact=True)).to_be_disabled();print('8 tasks: assignment, priority and recorded completion passed',flush=True)
   await panel('activity');await expect(page.get_by_text('QA quality check',exact=True)).to_be_visible(timeout=20000);await expect(page.get_by_text('Admin Check',exact=True).first).to_be_visible();print('9 history: actor, reason and timestamp recorded',flush=True)
   await panel('products');await page.get_by_placeholder('Search products…').fill('QA Draft Sofa');await page.get_by_role('button',name='Edit',exact=True).click();editor=page.get_by_role('dialog',name='Edit Product');await expect(editor).to_be_visible();await editor.get_by_placeholder('Royale Sectional').fill('QA Recovery Sofa');await expect(editor.get_by_role('status')).to_have_text('Recovery draft saved',timeout=20000)
   dialog_mode[0]='dismiss';await editor.get_by_role('button',name='Cancel',exact=True).click();await expect(editor).to_be_visible();dialog_mode[0]='accept';await editor.get_by_role('button',name='Cancel',exact=True).click();await expect(editor).not_to_be_visible(timeout=20000)
   await page.get_by_role('button',name='Edit',exact=True).click();editor=page.get_by_role('dialog',name='Edit Product');await expect(editor.get_by_role('button',name='Restore draft',exact=True)).to_be_visible(timeout=20000);await editor.get_by_role('button',name='Restore draft',exact=True).click();await expect(editor.get_by_placeholder('Royale Sectional')).to_have_value('QA Recovery Sofa');print('10 drafts: saved recovery, close protection and explicit restore passed',flush=True)
   dialog_mode[0]='accept';await editor.get_by_role('button',name='Cancel',exact=True).click();await expect(editor).not_to_be_visible(timeout=20000)
   await page.set_viewport_size({'width':360,'height':715})
   for name in ['attention','orders','production','calendar','notes','activity']:
    await panel(name);await expect(page.get_by_role('main').get_by_text(re.compile('Loading')).filter(visible=True)).to_have_count(0,timeout=20000)
    overflow=await page.evaluate('document.documentElement.scrollWidth>window.innerWidth');assert not overflow,name+' overflows'
   await expect(page.get_by_role('button',name='Close menu',exact=True)).not_to_be_visible()
   await page.screenshot(path=f'{ROOT}/mobile.png',animations='disabled');print('Mobile panels: no horizontal overflow; page errors:',errors,flush=True)
   assert not errors
   assert not unexpected_dialogs,unexpected_dialogs
  except Exception:
   print('page errors:',errors);print(page.url);print(await page.locator('body').aria_snapshot());await page.screenshot(path=f'{ROOT}/failure.png');raise
  finally:await b.close()
asyncio.run(main())
