"""Check the public crawl surface without network access or extra dependencies."""
import json
from html.parser import HTMLParser
from pathlib import Path
import re
import unittest
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser
import xml.etree.ElementTree as ET


PUBLIC = Path(__file__).parent / 'public'
BASE = 'https://aaugment.io'


class Head(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.meta = {}
        self.links = {}
        self.feed(html.split('</head>')[0])

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'meta':
            self.meta[attrs.get('name', attrs.get('property'))] = attrs.get('content', '')
        elif tag == 'link':
            self.links[attrs.get('rel')] = attrs.get('href')


class SearchDiscoveryTests(unittest.TestCase):
    def setUp(self):
        self.robots = RobotFileParser()
        self.robots.parse((PUBLIC / 'robots.txt').read_text().splitlines())
        self.urls = [node.text for node in ET.parse(PUBLIC / 'sitemap.xml').findall(
            '{*}url/{*}loc')]

    def test_sitemap_matches_indexable_html_and_metadata(self):
        expected = set()
        titles = set()
        for page in PUBLIC.rglob('*.html'):
            relative = page.relative_to(PUBLIC).as_posix()
            if relative.startswith('dev/') or relative == '404.html':
                continue
            html = page.read_text()
            head = Head(html)
            if 'noindex' in head.meta.get('robots', ''):
                continue
            self.assertTrue(relative.endswith('index.html'), relative)
            url = BASE + '/' + relative.removesuffix('index.html')
            expected.add(url)
            with self.subTest(url=url):
                self.assertEqual(head.links.get('canonical'), url)
                self.assertEqual(head.meta.get('og:url'), url)
                self.assertTrue(head.meta.get('description'))
                self.assertTrue(head.meta.get('og:title'))
                self.assertEqual(head.meta.get('twitter:card'), 'summary_large_image')
                self.assertEqual(head.links.get('describedby'), '/llms.txt')
                self.assertTrue((PUBLIC / urlsplit(head.meta['og:image']).path.lstrip('/')).is_file())
                title = re.search(r'<title>(.*?)</title>', html).group(1)
                self.assertNotIn(title, titles)
                titles.add(title)
                for agent in ('Googlebot', 'bingbot', 'OAI-SearchBot', 'Claude-SearchBot'):
                    self.assertTrue(self.robots.can_fetch(agent, url))
        self.assertEqual(set(self.urls), expected)
        self.assertEqual(len(self.urls), len(set(self.urls)))
        self.assertEqual(self.robots.site_maps(), [BASE + '/sitemap.xml'])

    def test_operational_routes_blocked_but_noindex_pages_crawlable(self):
        for path in ('/dev/', '/dev/login/', '/api/inquiry', '/api/analytics'):
            self.assertFalse(self.robots.can_fetch('*', BASE + path), path)
        # Crawlers must be able to read existing noindex directives.
        for path in ('/privacy/', '/presentations/', '/lifetime-scenarios/'):
            self.assertTrue(self.robots.can_fetch('*', BASE + path), path)
            self.assertNotIn(BASE + path, self.urls)

    def test_llms_links_resolve_to_public_files(self):
        text = (PUBLIC / 'llms.txt').read_text()
        self.assertTrue(text.startswith('# aAugment\n\n> '))
        self.assertIn('## ', text)
        for source in ('llms.txt', 'index.md'):
            for url in re.findall(r'\]\((https://[^)]+)\)', (PUBLIC / source).read_text()):
                parts = urlsplit(url)
                self.assertEqual(parts.netloc, 'aaugment.io')
                self.assertFalse(parts.path.startswith(('/dev/', '/api/')))
                target = PUBLIC / parts.path.lstrip('/')
                if target.is_dir():
                    target /= 'index.html'
                self.assertTrue(target.is_file(), url)
                if parts.fragment:
                    self.assertIn(f'id="{parts.fragment}"', target.read_text())
        self.assertEqual(Head((PUBLIC / 'index.html').read_text()).links['alternate'], '/index.md')

    def test_organization_and_website_schema_references(self):
        html = (PUBLIC / 'index.html').read_text()
        schema = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', html, re.S).group(1))
        graph = {node['@type']: node for node in schema['@graph']}
        self.assertEqual(set(graph), {'Organization', 'WebSite', 'WebPage'})
        self.assertEqual(graph['Organization']['name'], 'aAugment')
        self.assertEqual(graph['WebSite']['publisher']['@id'], graph['Organization']['@id'])
        self.assertEqual(graph['WebPage']['isPartOf']['@id'], graph['WebSite']['@id'])
        self.assertTrue((PUBLIC / urlsplit(graph['Organization']['logo']).path.lstrip('/')).is_file())


if __name__ == '__main__':
    unittest.main()
