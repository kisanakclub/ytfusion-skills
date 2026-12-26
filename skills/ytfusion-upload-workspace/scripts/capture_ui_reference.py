#!/usr/bin/env python3
"""Capture native YT Upload using fictional fixtures and intercepted requests.

Requires Jinja2, Playwright and Chromium. Reads only supplied templates/static
assets; no app import, server, live queue, account or credential is loaded.
"""
import argparse
import asyncio
from datetime import datetime, timedelta, timezone
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from urllib.parse import parse_qs, urlparse

from jinja2 import Environment, FileSystemLoader
from playwright.async_api import async_playwright

NOW = datetime(2026, 11, 27, 5, tzinfo=timezone.utc)
AVATAR = 'https://yt3.ggpht.com/synthetic-aurora'
EXTRA_CHANNELS = ['Hill House', 'Evening Studio', 'Garden Views', 'Small Spaces']
SOURCE_FILES = (
    'src/templates/base.html', 'src/templates/yt_upload.html',
    'src/templates/_yt_flow_guide.html', 'src/static/js/yt_flow_guide.js',
    'src/static/css/yt_flow_guide.css',
    'src/static/css/hds_gallery_controls.css', 'src/static/js/hds_gallery_controls.js',
    'src/static/js/hds_time.js', 'src/static/js/yt_drive_inbox.js',
    'src/static/js/yt_video_editor.js', 'src/static/js/yt_queue_metadata.js',
    'src/static/js/yt_drive_jobs.js', 'src/static/js/yt_channel_queue.js',
    'src/static/js/yt_drive_package_delete.js', 'src/static/js/yt_publication.js',
    'src/static/js/yt_queue_schedule.js', 'src/static/js/yt_upload_clock.js',
    'src/static/js/yt_queue_order.js', 'src/static/js/yt_upload_progress.js',
    'src/static/js/yt_completed_groups.js', 'src/static/js/hds_upload_sync.js',
    'src/static/css/hds_upload_sync.css', 'src/static/js/hds_project_links.js',
    'src/static/js/yt_video_duration.js', 'src/static/css/yt_drive_workspace.css',
    'src/static/js/yt_project_activity.js', 'src/static/css/yt_project_activity.css',
    'src/static/css/yt_drive_inbox.css', 'src/static/css/yt_channel_queue.css',
    'src/static/css/yt_queue_schedule.css', 'src/static/js/yt_parallel_settings.js',
    'src/static/css/hds_selection_focus.css',
)


def fixtures():
    names = ['A Quiet Courtyard in the Morning', 'Small Spaces, Thoughtful Details',
             'Warm Wood and Natural Light', 'A Studio for Slow Afternoons',
             'A Home Built Around the Garden']
    rows = []
    for index, title in enumerate(names):
        manifest = dict(jobId=f'synthetic-package-{index}', projectName=f'project-{index}',
                        draftName='Final', projectId=f'synthetic-project-{index}',
                        projectRef=dict(projectType='batch', batchKey='Quiet Spaces', projectKey=f'project-{index}'),
                        collectionId='synthetic-collection', collectionName='Studio Collection',
                        batchName='Quiet Spaces', sourceProfile=dict(profileId='synthetic-profile', displayName='Aurora Studio'),
                        original_duration_seconds=720 + index * 85,
                        youtube=dict(title=title, description='Fictional reference video.', tags=['design'],
                                     category='22', privacy='private'))
        if index % 2 == 0:
            manifest.update(thumbnailFile='thumbnail.png', uploadMetadataRevision='example-v2')
        if index == 4:
            manifest['extended_duration'] = dict(minutes=120, musicCount=3)
        row = dict(manifest=manifest, manifestPath=f'Studio/Metadata/{index}.json',
                   driveCreatedAt=(NOW - timedelta(hours=index)).isoformat(),
                   root='Synthetic Drive', matchCount=1,
                   video=dict(id=f'synthetic-file-{index}', name=f'{title}.mp4',
                              size=(index + 2) * 320000000))
        if manifest.get('thumbnailFile'):
            row['thumbnail'] = dict(id=f'thumb-{index}')
        if index == 2:
            row['uploadHistory'] = dict(videoId='synthetic-upload', channel='Aurora Studio',
                                        url='https://www.youtube.com/watch?v=synthetic-upload')
        if index == 3:
            row['video'] = None
        rows.append(row)
    queues = [dict(id='synthetic-private', channel='aurora', mode='private', name='Studio Collection', paused=True,
                   settings={}, created=NOW.timestamp()),
              dict(id='synthetic-scheduled', channel='quiet', mode='scheduled', name='', paused=True,
                   settings={}, created=NOW.timestamp())]
    jobs = []
    for index in range(2):
        payload = dict(title=names[index], channel_id='aurora', channel_name='Aurora Studio',
                       privacy='private', video_name=names[index] + '.mp4', video_path=f'drive://synthetic-file-{index}',
                       project=f'project-{index}', draft_name='Final', _drive_job_id=f'synthetic-package-{index}',
                       original_duration_seconds=720 + index * 85,
                       _drive_source=dict(root='Synthetic Drive', manifestPath=rows[index]['manifestPath'],
                                          videoPath=f'Studio/Videos/{index}.mp4'),
                       collectionName='Studio Collection', collectionId='synthetic-collection')
        if rows[index]['manifest'].get('thumbnailFile'):
            payload.update(thumbnail_mode='source', _drive_metadata_revision='example-v2',
                           thumbnail_path=f'drive-thumbnail://synthetic-package-{index}/thumbnail.png')
        else:
            payload.update(thumbnail_mode='none', thumbnail_path='')
        jobs.append(dict(id=f'synthetic-job-{index}', queue_id=queues[0]['id'], channel='aurora', state='queued',
                         position=index, created=NOW.timestamp(), updated=NOW.timestamp(),
                         run_at=NOW.timestamp() + (index + 2) * 86400, estimate_minutes=25,
                         payload=payload, result={}, progress={}))
    for index in range(len(rows), 56):
        title = f'Quiet Spaces · Episode {index + 1}'
        manifest = dict(rows[0]['manifest'], jobId=f'synthetic-package-{index}',
                        projectId=f'synthetic-project-{index}', projectName=f'project-{index}',
                        projectRef=dict(projectType='batch', batchKey='Quiet Spaces', projectKey=f'project-{index}'),
                        youtube=dict(rows[0]['manifest']['youtube'], title=title))
        rows.append(dict(rows[0], manifest=manifest, thumbnail=dict(id=f'thumb-{index}'),
                         manifestPath=f'Studio/Metadata/{index}.json',
                         driveCreatedAt=(NOW - timedelta(hours=index)).isoformat(),
                         video=dict(id=f'synthetic-file-{index}', name=f'{title}.mp4', size=320000000)))
    # Native Space bridges can return complete manifests. Device coverage is
    # separate from the time that Drive metadata was last checked.
    for index, row in enumerate(rows):
        row.update(queueKnown=True, queueCheckedAt=NOW.timestamp() - 60, queueActivity=[])
        if row['video']:
            row['video']['path'] = f'Studio/Videos/{index}.mp4'
    rows[5].update(queueKnown=False, historyPending=True)
    rows[6]['queueActivity'] = [dict(kind='youtube', state='queued', local=False,
                                    packageId=rows[6]['manifest']['jobId'], draft='Final',
                                    device='synthetic-peer', deviceLabel='Studio VPS',
                                    channel='Quiet Atlas', runAt=NOW.timestamp() + 86400)]
    return rows, dict(jobs=jobs, queues=queues, paused=[], reservations=[])


async def capture(args):
    source, output = args.source.resolve(), args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    for name in SOURCE_FILES:
        if not (source / name).is_file():
            raise ValueError('Required native source missing: ' + name)
    html = Environment(loader=FileSystemLoader(source / 'src/templates')).get_template('yt_upload.html').render(
        url_path=lambda path: path, root_path='', url_for=lambda *a, **kw: '/',
        get_flashed_messages=lambda request: [], request={'app': {'state': {}}}, username='UI reference',
        installation_device=lambda: 'local', dashboard_home=lambda request: '/',
        hds_collection_context='synthetic-collection')
    rows, snapshot = fixtures()
    errors, writes = [], []
    async with async_playwright() as playwright:
        options = dict(headless=True)
        if args.browser:
            options['executable_path'] = str(args.browser)
        browser = await playwright.chromium.launch(**options)
        page = await browser.new_page(viewport=dict(width=1440, height=1100), device_scale_factor=1)
        page.on('pageerror', lambda error: errors.append(str(error)))
        await page.clock.install(time=NOW)
        await page.add_init_script("localStorage.setItem('theme','dark-mode'); localStorage.setItem('sidebarCollapsed','true');")

        async def route(request):
            req = request.request
            parsed = urlparse(req.url)
            path = parsed.path
            if req.url == AVATAR:
                svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
                       '<rect width="64" height="64" fill="#396085"/>'
                       '<circle cx="40" cy="22" r="12" fill="#ffefac"/>'
                       '<path d="M0 40L17 24L38 42L52 32L64 40V64H0Z" fill="#66c7ba"/>'
                       '<path d="M0 56L30 38L64 49V64H0Z" fill="#163759"/></svg>')
                await request.fulfill(content_type='image/svg+xml', body=svg)
            elif parsed.hostname != 'reference.invalid':
                await request.fulfill(status=204, body='')
            elif req.method != 'GET':
                if path.endswith('/channel_queue/preview'):
                    preview = req.post_data_json
                    assert preview['queue_id'] == 'synthetic-public' and preview['when_ready']
                    assert len(preview['jobs']) == 1
                    start = NOW.timestamp()
                    slot = dict(index=0, title=preview['jobs'][0]['title'], start=start,
                                adjusted=False, overlap=False, late=False,
                                end=start + preview['jobs'][0]['estimate_minutes'] * 60)
                    await request.fulfill(json=dict(success=True, slots=[slot], reservations=[], server_now=start))
                    return
                if path.endswith('/drive_package_delete/preview'):
                    selection = {item['manifestPath'] for item in req.post_data_json['packages']}
                    selected = [row for row in rows if row['manifestPath'] in selection]
                    await request.fulfill(json=dict(success=True, plan=dict(
                        id='synthetic-preview-only', packageCount=len(selected), fileCount=3*len(selected), sharedFiles=0,
                        bytes=sum(row.get('video', {}).get('size', 0) for row in selected),
                        packages=[dict(title=row['manifest']['youtube']['title'], context='Example Collection · Home Design · Batch 1') for row in selected])))
                    return
                # Native status-refresh is a read-like POST; fixtures never contact a backend.
                if path.endswith('/publications'):
                    await request.fulfill(json=dict(success=True, rows=[], google_requests=0))
                elif path.endswith(('/status_refresh', '/upload_sync')):
                    await request.fulfill(json=dict(success=True, state='done', parts={}, checkedAt=NOW.timestamp()))
                else:
                    writes.append(path)
                    await request.fulfill(status=405, json=dict(success=False, error='Reference is read-only'))
            elif path == '/preview':
                await request.fulfill(content_type='text/html', body=html)
            elif path.startswith('/static/'):
                asset = (source / 'src' / path.lstrip('/')).resolve()
                if asset.is_relative_to(source / 'src/static') and asset.is_file():
                    await request.fulfill(path=str(asset))
                else:
                    await request.fulfill(status=404, body='')
            elif path.endswith('/drive_thumbnail'):
                svg = '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="#213f43"/><path d="M20 72V37L80 9l60 28v35H20m20 0V44h80v28" fill="#a1b5a1"/><rect x="65" y="42" width="30" height="30" fill="#526d65"/></svg>'
                if parse_qs(parsed.query).get('full') == ['true']:
                    svg = svg.replace('width="160" height="90"', 'viewBox="0 0 160 90" width="1280" height="720"', 1)
                await request.fulfill(content_type='image/svg+xml', body=svg)
            else:
                data = dict(success=True)
                if path.endswith('/settings'):
                    data.update(installationRole='vps', trashSupported=False)
                elif path.endswith('/init'):
                    channels = [dict(id='aurora', name='Aurora Studio', email='creator@example.org',
                                     manager_email='manager@example.org', thumbnail_url=AVATAR),
                                dict(id='quiet', name='Quiet Atlas')]
                    channels.extend(dict(id=name, name=name) for name in EXTRA_CHANNELS)
                    data.update(projects=[], channels=channels, categories={}, channel_mappings={})
                elif path.endswith('/drive_context'):
                    data.update(ready=True, account='creator@example.com', root='Synthetic Drive')
                elif path.endswith('/drive_inbox'):
                    # The native stream reader consumes NDJSON even for this offline fixture.
                    body = '\n'.join(json.dumps(dict(type='row', row=row)) for row in rows)
                    body += '\n' + json.dumps(dict(type='done', checkedAt=NOW.timestamp())) + '\n'
                    if parse_qs(parsed.query).get('stream') == ['true']:
                        await request.fulfill(content_type='application/x-ndjson', body=body)
                    else:
                        await request.fulfill(json=dict(success=True, rows=rows, available=True,
                                                       checkedAt=NOW.timestamp(), snapshotReadAt=NOW.timestamp()))
                    return
                elif path.endswith('/channel_queue'):
                    data.update(snapshot, server_now=NOW.timestamp())
                elif path.endswith('/status'):
                    data.update(jobs=[], status='idle')
                elif path.endswith('/storage'):
                    data.update(total=80000000000, free=42000000000)
                elif path.endswith('/status_refresh'):
                    data.update(state='done', parts={}, checkedAt=NOW.timestamp())
                elif path.endswith(('/staged', '/recovery')):
                    data.update(rows=[])
                elif path.endswith('/drive_jobs'):
                    data.update(jobs=[])
                elif path.endswith('/parallel_settings'):
                    data.update(max_parallel=1)
                elif path.endswith('/upload_sync'):
                    data.update(state='done', lastSuccess=NOW.timestamp(), revision=1,
                                refresh=dict(state='done', finishedAt=NOW.timestamp(),
                                             parts={key: dict(state='done', checkedAt=NOW.timestamp())
                                                    for key in ('drive', 'history', 'devices')}))
                elif path.endswith('/project_activity'):
                    data.update(projects=[dict(projectId=rows[6]['manifest']['projectId'],
                                               title=rows[6]['manifest']['youtube']['title'],
                                               observations=rows[6]['queueActivity'])],
                                version=1, connected=True, queueError=False,
                                health=dict(lastSuccess=NOW.timestamp() - 60))
                elif path.endswith('/collection-location'):
                    data.update(activePath='/synthetic/Studio Collection',
                                available=True, status='ready')
                await request.fulfill(json=data)

        delete_job = dict(id='synthetic-delete-job', kind='trash_packages', state='running',
                          progress=dict(status='checking_packages', completedFiles=0,
                                        totalFiles=3, completedPackages=0, totalPackages=1))
        async def deletion_route(request):
            # Simulate only the fictional plan returned by the intercepted
            # preview. Never permit a real backend or Drive mutation.
            if urlparse(request.request.url).hostname != 'reference.invalid':
                await request.fulfill(status=405, body='Blocked')
                return
            await request.fulfill(json=dict(success=True, job=delete_job))
        await page.route('**/*', route)
        await page.route('http://reference.invalid/api/hds/yt_upload/drive_package_delete/synthetic-preview-only', deletion_route)
        await page.goto('http://reference.invalid/preview')
        # Wait for the native sidebar transition on every viewport change.
        async def resize(size):
            await page.set_viewport_size(size)
            await page.locator('#sidebar').evaluate("el => Promise.allSettled(el.getAnimations().map(a => a.finished))")

        await page.wait_for_function("_yuMode === 'vps' && yuChannelReady && !document.querySelector('.yu-workspace').inert")
        await page.evaluate("yuShowWorkspace('drive')")
        await page.wait_for_function("_yuDriveRows.length === 56 && !window._yuDriveLoading")
        assert await page.locator('#yuInboxSort').input_value() == 'newest'
        assert await page.locator('[data-yu-sort=arrival]').inner_text() == 'Added to Drive'
        assert await page.locator('.yu-inbox-arrival time').first.inner_text() == '27 Nov, 12:00 WIB'
        assert 'Aurora Studio' in await page.locator('.yu-inbox-queue-destination').first.inner_text()
        assert 'Upload start' in await page.locator('.yu-inbox-queue-destination').first.inner_text()
        assert await page.locator('#yuInboxPagination').is_visible()
        assert await page.locator('#yuDriveRows .yu-library-row').count() == 50
        assert await page.locator('#yuDriveRows [data-index="4"] .yu-drive-select').get_attribute('data-selectable') == 'true'
        assert await page.locator('#yuDriveRows [data-index="5"] .yu-inbox-badge').inner_text() == 'History pending'
        assert 'Studio VPS' in await page.locator('#yuDriveRows [data-index="6"] .yu-inbox-queue-destination').inner_text()
        for index in (5, 6):
            assert await page.locator(f'#yuDriveRows [data-index="{index}"] .yu-drive-select').get_attribute('data-selectable') == 'false'
        assert not await page.locator('#yuDriveMsg').inner_text()
        area = page.locator('.yu-page')
        await area.screenshot(path=str(output / 'drive-inbox-desktop.png'))
        # Inbox previews are on demand. The same read-only viewer opens for a
        # queued server job. It must not toggle selection or expose editor actions.
        first = page.locator('#yuDriveRows .yu-library-row').first
        assert not await page.locator('#yuDriveRows .yu-library-row').nth(1).locator('.yu-inbox-preview').count()

        async def preview(trigger, viewport):
            # The default center hit must stay clear of the edit/remove actions.
            await trigger.click(timeout=5000)
            await page.wait_for_function("!document.getElementById('yuThumbViewerDownload').disabled", timeout=5000)
            image_url = await page.locator('#yuThumbPreviewImage').get_attribute('src')
            assert parse_qs(urlparse(image_url).query) == dict(
                manifestPath=[rows[0]['manifestPath']], v=['example-v2'], full=['true'])
            for suffix in ('Select', 'Default', 'Thumbs', 'Filters'):
                assert await page.locator('#yuThumbViewer' + suffix).is_hidden()
            await page.locator('#yuThumbPreviewOverlay').screenshot(path=str(output / f'thumbnail-preview-{viewport}.png'))
            await page.keyboard.press('Escape')
            await page.locator('#yuThumbPreviewOverlay').wait_for(state='hidden')

        await preview(first.locator('.yu-inbox-preview'), 'desktop')
        assert not await page.locator('#yuDriveRows .yu-drive-select:checked').count()
        await page.locator('.yu-drive-select[data-selectable="true"]').first.check()
        await page.locator('#yuDeleteSelectedPackages').click()
        await page.wait_for_function("document.getElementById('yuPackageDeleteConfirm').textContent === 'Move 1 to Trash'")
        await page.locator('#yuPackageDeleteDialog').screenshot(path=str(output / 'drive-package-delete-desktop.png'))
        await page.locator('#yuPackageDeleteConfirm').click()
        await page.wait_for_function("document.getElementById('yuPackageDeletePercent').textContent === 'Checking packages…'")
        assert await page.locator('#yuPackageDeleteBar').get_attribute('value') is None
        delete_job['progress'].update(status='trashing', completedFiles=2)
        await page.wait_for_function("document.getElementById('yuPackageDeletePercent').textContent === '66%'")
        assert await page.locator('#yuPackageDeleteCounts').inner_text() == '2/3 files · 0/1 packages'
        await page.locator('#yuPackageDeleteDialog').screenshot(path=str(output / 'drive-package-delete-progress-desktop.png'))
        await resize(dict(width=430, height=900))
        await page.locator('#yuPackageDeleteDialog').screenshot(path=str(output / 'drive-package-delete-progress-mobile.png'))
        await resize(dict(width=1440, height=1100))
        delete_job.update(state='done', result=dict(packageCount=1, fileCount=3))
        await page.wait_for_function("document.getElementById('yuPackageDeletePercent').textContent === '100%'")
        assert await page.locator('#yuPackageDeleteCounts').inner_text() == '3/3 files · 1/1 packages'
        await page.get_by_role('dialog', name='Delete Drive packages').get_by_role('button', name='Done', exact=True).click()
        await page.locator('#yuInboxClearSelection').click()
        await resize(dict(width=430, height=1100))
        # Omit the native app-shell header, which is not reproduced inside Muse.
        await page.locator('.yu-workspace').screenshot(path=str(output / 'drive-inbox-mobile.png'))
        await resize(dict(width=1440, height=1100))
        # Use the intercepted snapshot so status refreshes always match the
        # synthetic cards, even if a local poll completes while taking a screenshot.
        for i, channel in enumerate(EXTRA_CHANNELS):
            queue_id = f'example-{i}'
            snapshot['queues'].append(dict(id=queue_id, channel=channel, mode='public', paused=False))
            for n in range(3 + i):
                snapshot['jobs'].append(dict(snapshot['jobs'][0], id=f'{queue_id}-{n}', channel=channel,
                                             queue_id=queue_id, run_at=NOW.timestamp() + (i + 1)*7200 + n*86400,
                                             payload=dict(title=f'Example video {n}', privacy='public', channel_id=channel)))
        await page.evaluate("yuShowWorkspace('queue')")
        await page.wait_for_function("!yuChannelLoading")
        await page.evaluate("yuPollChannelQueue()")
        headers = page.locator('.yu-channel-group:not([open]) > summary')
        assert await headers.count() == 6
        assert await headers.locator('.yu-account-trigger').count() == 6
        await page.wait_for_function("document.querySelector('.yu-account-trigger img')?.naturalWidth > 0")
        assert await headers.filter(has_text='Waiting for schedule').count() == 4
        assert await headers.evaluate_all("rows=>rows.every(r=>r.offsetHeight>=52 && r.offsetHeight<=60)")
        async def capture_account(viewport):
            trigger = page.get_by_role('button', name='Channel details for Aurora Studio')
            await trigger.click()
            dialog = page.locator('#yuChannelAccount')
            assert await dialog.locator('dd').all_text_contents() == [
                'aurora', 'creator@example.org', 'manager@example.org']
            assert await dialog.locator('a').evaluate_all("links=>links.map(link=>link.getAttribute('href'))") == [
                '/channel-stats#channel=aurora', '/channel_manager#account=aurora']
            await dialog.screenshot(path=str(output / f'channel-account-{viewport}.png'))
            await page.keyboard.press('Escape')
            await dialog.wait_for(state='detached')
            assert await headers.count() == 6
            assert await trigger.evaluate("e=>e===document.activeElement")
            await trigger.blur()
            await page.mouse.move(1, 1)

        await area.screenshot(path=str(output / 'upload-queue-compact-desktop.png'))
        await capture_account('desktop')
        await resize(dict(width=390, height=844))
        assert await headers.evaluate_all("rows=>rows.every(r=>r.scrollWidth<=r.clientWidth+1)")
        await page.locator('.yu-workspace').screenshot(path=str(output / 'upload-queue-compact-mobile.png'))
        await capture_account('mobile')
        snapshot['queues'] = [q for q in snapshot['queues'] if not q['id'].startswith('example-')]
        snapshot['jobs'] = [j for j in snapshot['jobs'] if not j['id'].startswith('example-')]
        await page.wait_for_function("!yuChannelLoading")
        await page.evaluate("yuPollChannelQueue()")
        await resize(dict(width=1440, height=1100))
        await page.evaluate("yuShowWorkspace('queue'); yuChannelOpen.set('synthetic-private',true);yuRenderQueue();")
        await page.locator('.yu-channel-group').first.wait_for()
        await area.screenshot(path=str(output / 'upload-queue-desktop.png'))
        await resize(dict(width=430, height=1100))
        await page.locator('.yu-workspace').screenshot(path=str(output / 'upload-queue-mobile.png'))
        await preview(page.locator('.yu-channel-thumb-frame[role=button]').first, 'mobile')
        await resize(dict(width=1440, height=1100))
        await page.evaluate("yuOpenQueueSchedule('synthetic-private')")
        await page.locator('#yuQueueScheduleDialog').wait_for(state='visible')
        await page.locator('#yuQueueScheduleDialog').screenshot(path=str(output / 'queue-settings-desktop.png'))
        await page.locator('#yuQueueScheduleDialog').evaluate('(dialog) => dialog.close()')
        await page.evaluate("yuOpenVpsGuide()")
        guide = page.locator('#yuFlowGuide')
        await guide.locator('.yuf-motion[aria-label="Pause animation"]').evaluate_all(
            '(buttons) => buttons.forEach(button => button.click())')
        await guide.screenshot(path=str(output / 'how-it-works-desktop.png'))
        await resize(dict(width=390, height=758))
        await guide.screenshot(path=str(output / 'how-it-works-mobile.png'))
        await guide.locator('[data-close]').click()
        await resize(dict(width=1440, height=1100))

        # A prepared source belongs in the In queue facet, but its badge must
        # not claim executor acceptance. This state is distinct from the two
        # accepted queued jobs already pictured above. All data is fictional.
        prepared = dict(
            queue_id='synthetic-scheduled', project='project-4',
            projectRef=rows[4]['manifest']['projectRef'], draft_name='Final',
            channel_id='quiet', privacy='scheduled',
            title=rows[4]['manifest']['youtube']['title'], description='Fictional reference video.',
            tags=['design'], category_id='22', made_for_kids=False,
            contains_synthetic_media=True, publish_at=(NOW + timedelta(days=5)).isoformat(),
            video_path='drive://synthetic-file-4', video_name=rows[4]['video']['name'],
            original_duration_seconds=1060, extended_duration=dict(minutes=120, musicCount=3),
            _drive_job_id='synthetic-package-4',
            thumbnail_path='drive-thumbnail://synthetic-package-4/thumbnail.png',
            _drive_thumbnail_path='drive-thumbnail://synthetic-package-4/thumbnail.png',
            _drive_metadata_revision='example-v2',
            _drive_source=dict(root='Synthetic Drive', manifestPath=rows[4]['manifestPath'],
                               videoPath='Studio/Videos/4.mp4'),
            _filename_match_checked=True, _filename_match_version=2,
            collectionName='Studio Collection', collectionId='synthetic-collection')
        await page.evaluate('''draft => {
            yuQueue.push(draft);
            yuChannelOpen.set('synthetic-scheduled',true);
            yuRenderQueue();
        }''', prepared)
        assert await area.locator('.yu-draft-media-row .yu-row-time select').count() == 0
        assert await area.locator('.yu-draft-media-row .yu-row-playlist button').count() == 1
        await area.screenshot(path=str(output / 'upload-queue-prepared-desktop.png'))
        await page.get_by_role('button',name='Select drafts',exact=True).click()
        await page.get_by_role('checkbox',name='Select all drafts').check()
        await area.screenshot(path=str(output / 'upload-queue-selected-desktop.png'))
        await page.get_by_role('button',name='Done',exact=True).click()
        await page.mouse.move(0, 0)
        await page.evaluate("yuShowWorkspace('drive')")
        prepared_row = page.locator('#yuDriveRows .yu-library-row').filter(has_text=prepared['title'])
        assert await prepared_row.locator('.yu-inbox-badge').inner_text() == 'Prepared'
        assert await prepared_row.locator('.yu-drive-select').get_attribute('data-selectable') == 'false'
        assert 'target 2:00:00 · 3 songs' in await prepared_row.locator('.yu-video-duration').inner_text()
        assert 'Aurora Studio' in await page.locator('.yu-inbox-queue-destination').first.inner_text()
        assert not await prepared_row.locator('.yu-inbox-queue-destination').count()
        # Leave the floating Schedule overview button outside the Inbox crop.
        await resize(dict(width=1920, height=1100))
        assert await area.evaluate("""el => el.getBoundingClientRect().right <=
            document.getElementById('yuScheduleOverviewBtn').getBoundingClientRect().left""")
        await area.screenshot(path=str(output / 'drive-inbox-prepared-desktop.png'))
        await resize(dict(width=1440, height=1100))
        # Resolve two accepted schedules from the receipts alone. The second
        # has elapsed. Show its saved time without a pending task.
        await page.evaluate("""() => {
            yuQueue.length=0;
            yuShowWorkspace('queue');
            yuChannelOpen.set('synthetic-private',false);
            yuChannelOpen.set('synthetic-scheduled',true);
            yuChannelSnapshot.jobs.forEach((job,i)=>{
                const videoId='0000000000'+i;
                const publish_at = new Date(Date.now()+(i?-1:1)*3600000).toISOString();
                job.state='done';
                job.queue_id='synthetic-scheduled';
                job.channel='quiet';
                job.run_at=(Date.now()-9000000)/1000;
                job.updated=(Date.now()-7200000)/1000;
                Object.assign(job.payload,{privacy:'scheduled',publish_at,channel_id:'quiet',channel_name:'Quiet Spaces'});
                job.result={videoId,youtube:{video_id:videoId,channel_id:'UC_SYNTHETIC_1',privacy:'private',
                    saved_at:new Date(job.updated*1000).toISOString(),publish_at}};
            });
            yuRenderQueue();
        }""")
        completed=page.locator('details.yu-channel-completed')
        await completed.locator('summary').click()
        assert await completed.locator('summary .yu-completed-count').inner_text() == '2'
        assert not await completed.locator('summary [data-yu-publication]').count()
        assert sorted(await completed.locator('[data-yu-publication]').evaluate_all(
            'rows => rows.map(row => row.dataset.yuPublication)')) == ['Scheduled', 'Scheduled for']
        assert 'WIB' in await completed.inner_text()
        await page.locator('.yu-workspace').screenshot(path=str(output/'upload-queue-completed-desktop.png'))
        await resize(dict(width=430,height=1000))
        await page.locator('.yu-workspace').screenshot(path=str(output/'upload-queue-completed-mobile.png'))
        # Idle public queue, illustrating the difference between saving and starting.
        await page.evaluate("""draft => {
            yuChannelSnapshot.queues.push({id:'synthetic-public',channel:'quiet',mode:'public',
                name:'',paused:false,settings:{},created:Date.now()/1000});
            yuQueue.push({...draft, queue_id:'synthetic-public', privacy:'public',publish_at:''});
            yuRenderQueue();
            return yuOpenChannelBooking('synthetic-public');
        }""", prepared)
        booking = page.locator('#yuChannelBooking')
        assert prepared['title'] in await booking.locator('#yuBookingPreview').inner_text()
        assert await booking.locator('#yuBookingLaunch').is_enabled()
        assert await booking.locator('#yuBookingApply').is_enabled()
        assert not await booking.locator('#yuBookingAvailability').is_visible()
        await booking.screenshot(path=str(output/'when-ready-mobile.png'))
        await resize(dict(width=1440,height=1100))
        await booking.screenshot(path=str(output/'when-ready-desktop.png'))
        assert not errors, errors
        assert not writes, writes
        await browser.close()
    manifest = dict(source_repository='https://github.com/kisanakclub/Yt_FusionX',
                    source_commit=subprocess.check_output(['git', '-C', str(source), 'rev-parse', 'HEAD'], text=True).strip(),
                    source_has_local_changes=bool(subprocess.check_output(
                        ['git', '-C', str(source), 'status', '--porcelain', '--', *SOURCE_FILES], text=True).strip()),
                    synthetic_data=True,
                    scenarios=dict(
                        compact='Six collapsed server queues with different channels, modes and saved timing.',
                        account='Native channel details with a synthetic avatar, email and manager. Both page links were checked without navigation.',
                        timing='One Extended draft in an idle Publish on upload queue with When ready selected. No submission.',
                        guide='Animated example with fictional Local and VPS devices, Drive packages and upload receipts.',
                        completed='Two completed upload jobs, one future schedule and one elapsed schedule with its saved time.',
                        accepted='Two accepted private queued jobs with recorded upload starts.',
                        inbox='Verified device reports, a queued package on a second server, and a completed upload awaiting history.',
                        thumbnail_preview='Inbox and server queue with and without a declared thumbnail. The read-only viewer opens a synthetic revisioned image.',
                        prepared='One scheduled draft with source Extended settings; Prepared badge, no worker destination.',
                        package_deletion='Fictional confirmation and simulated progress lifecycle; all requests intercepted, no real deletion.',
                        limitations='Offline UI fixtures only; no upload, scheduler or executor proof.'),
                    source_sha256={name: hashlib.sha256((source / name).read_bytes()).hexdigest() for name in SOURCE_FILES},
                    images=sorted(path.name for path in output.glob('*.png')))
    (output / 'source.json').write_text(json.dumps(manifest, indent=2) + '\n')
    print(json.dumps(dict(source_commit=manifest['source_commit'], images=manifest['images'],
                          page_errors=errors, write_requests=writes)))


def thumbnail_preview(source, output):
    """Save only the review images. Keep the approved extraction manifest intact."""
    manifest = json.loads((source / 'source.json').read_text())
    manifest['review_status'] = 'Preview for review only. Check source revision and the native Space kit before promotion.'
    manifest['images'] = [f'{scope}-{screen}.png' for scope in ('drive-inbox', 'upload-queue', 'thumbnail-preview')
                          for screen in ('desktop', 'mobile')]
    manifest['scenarios'] = {key: manifest['scenarios'][key] for key in ('accepted', 'thumbnail_preview', 'limitations')}
    output.mkdir(parents=True, exist_ok=True)
    for name in manifest['images']:
        shutil.copyfile(source / name, output / name)
    (output / 'source.json').write_text(json.dumps(manifest, indent=2) + '\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True)
    parser.add_argument('--browser', type=Path)
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1] / 'references/ui')
    parser.add_argument('--thumbnail-preview', action='store_true',
                        help='Keep only Inbox, Queue and thumbnail previews under the preview/ subfolder.')
    args = parser.parse_args()
    if args.thumbnail_preview:
        preview_dir = args.output / 'preview'
        with TemporaryDirectory() as temporary:
            args.output = Path(temporary)
            asyncio.run(capture(args))
            thumbnail_preview(args.output, preview_dir)
    else:
        asyncio.run(capture(args))
